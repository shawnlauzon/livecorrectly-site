// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/db', () => ({
  setAustinLocal: vi.fn(),
  getSubscriberById: vi.fn(),
  getSubscriberByEmailIgnoreCase: vi.fn(),
  getSubscriberByUnsubToken: vi.fn(),
  updateEmailStatus: vi.fn(),
  recordEmailEvent: vi.fn(),
  advanceEmailSeries: vi.fn(),
  setWelcomeResendStep: vi.fn(),
}));
vi.mock('@/lib/email/resubscribe', () => ({ resubscribe: vi.fn() }));
vi.mock('@/lib/email/purchase', () => ({ confirmPurchase: vi.fn() }));
vi.mock('@/lib/resend/contacts', () => ({ unsubscribeContactInResend: vi.fn() }));
vi.mock('@/lib/email/send', () => ({
  sendWelcomeEmail: vi.fn(),
  sendAdminNotification: vi.fn(),
  formatEmailRecipient: vi.fn(),
  buildUnsubscribeUrl: vi.fn(),
}));
vi.mock('@/lib/year-ahead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/year-ahead')>()),
  createYearAheadCheckout: vi.fn(),
}));

import * as db from '@/lib/db';
import { resubscribe } from '@/lib/email/resubscribe';
import { confirmPurchase } from '@/lib/email/purchase';
import { createYearAheadCheckout } from '@/lib/year-ahead';
import { ADMIN_MARKER_COOKIE, isAdminMarked } from '@/lib/admin-marker';
import { setAdminPassword, clearAdminPassword, getAdminPassword } from '@/lib/admin-client-auth';
import { POST as austin } from '@/app/api/subscribers/[id]/austin/route';
import { POST as resubscribeRoute } from '@/app/api/subscribers/[id]/resubscribe/route';
import { POST as restart } from '@/app/api/subscribers/[id]/restart-series/route';
import { POST as purchase } from '@/app/api/guide/purchase/route';
import { POST as checkout } from '@/app/api/year-ahead/checkout/route';
import { GET as unsubscribe } from '@/app/api/unsubscribe/route';
import { GET as guideBuy } from '@/app/(public)/guide/buy/route';

const ID = '11111111-1111-4111-8111-111111111111';
const SUBSCRIBER = { id: ID, email: 'reader@example.com', email_status: 'active', next_step: 5, unsub_token: 'tok' };

function req(url: string, init: { method?: string; body?: BodyInit; headers?: Record<string, string> } = {}, admin = true) {
  const request = new NextRequest(`https://www.livecorrectly.com${url}`, {
    method: init.method ?? 'POST',
    body: init.body,
    headers: init.headers,
  });
  // Set directly: this test environment drops a Cookie header from requests
  if (admin) request.cookies.set(ADMIN_MARKER_COOKIE, '1');
  return request;
}
const params = { params: Promise.resolve({ id: ID }) };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.getSubscriberById).mockResolvedValue(SUBSCRIBER as never);
  vi.mocked(db.getSubscriberByUnsubToken).mockResolvedValue(SUBSCRIBER as never);
  vi.mocked(createYearAheadCheckout).mockResolvedValue('https://checkout.stripe.com/x');
  vi.stubEnv('RESEND_API_KEY', 're_test');
  document.cookie = `${ADMIN_MARKER_COOKIE}=; Max-Age=0; Path=/`;
  localStorage.clear();
});
afterEach(() => vi.unstubAllEnvs());

describe('the admin flag', () => {
  it('is set when the admin signs in and removed when they sign out', () => {
    expect(isAdminMarked()).toBe(false);
    setAdminPassword('pw');
    expect(isAdminMarked()).toBe(true);
    clearAdminPassword();
    expect(isAdminMarked()).toBe(false);
  });

  it('is set for a browser that was already signed in', () => {
    localStorage.setItem('adminPassword', 'pw');
    expect(isAdminMarked()).toBe(false);
    getAdminPassword();
    expect(isAdminMarked()).toBe(true);
  });
});

// From an admin browser, a reader's personalized link shows their content but
// changes nothing for them.
describe('a reader\'s link followed from the admin browser', () => {
  it('Austin answer: not saved', async () => {
    const res = await austin(req(`/api/subscribers/${ID}/austin`, { body: JSON.stringify({ local: true }) }), params);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, adminPreview: true });
    expect(db.setAustinLocal).not.toHaveBeenCalled();
  });

  it('Resubscribe: nothing changes', async () => {
    const res = await resubscribeRoute(req(`/api/subscribers/${ID}/resubscribe`), params);
    expect(await res.json()).toEqual({ ok: true, adminPreview: true });
    expect(resubscribe).not.toHaveBeenCalled();
  });

  it('Restart the series: nothing changes and nothing is sent', async () => {
    const res = await restart(req(`/api/subscribers/${ID}/restart-series`), params);
    expect(await res.json()).toEqual({ ok: true, adminPreview: true });
    expect(db.advanceEmailSeries).not.toHaveBeenCalled();
    expect(db.setWelcomeResendStep).not.toHaveBeenCalled();
  });

  it('Purchase report: no confirmation to the reader', async () => {
    const res = await purchase(req('/api/guide/purchase', {
      body: JSON.stringify({ session_id: 'cs_test_abc', subscriber_id: ID }),
    }));
    expect(res.status).toBe(200);
    expect(confirmPurchase).not.toHaveBeenCalled();
  });

  it('Year-ahead checkout: the reader\'s email is not filled in or attached', async () => {
    await checkout(req('/api/year-ahead/checkout', {
      body: new URLSearchParams({ guided: 'no', s: ID }),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }));
    expect(createYearAheadCheckout).toHaveBeenCalledWith(expect.objectContaining({ subscriber: undefined }));
  });

  it('Unsubscribe link: they stay subscribed, and the page says why', async () => {
    const res = await unsubscribe(req('/api/unsubscribe?token=tok', { method: 'GET' }));
    expect(db.updateEmailStatus).not.toHaveBeenCalled();
    const html = await res.text();
    expect(html).toContain('Admin preview');
    expect(html).not.toContain('gtag(');
  });

  it('Guide buy link: not attributed to the reader', async () => {
    const res = await guideBuy(req(`/guide/buy?s=${ID}`, { method: 'GET' }));
    expect(res.headers.get('location')).toMatch(/^https:\/\/buy\.stripe\.com\//);
    expect(res.headers.get('location')).not.toContain('client_reference_id');
    expect(res.headers.get('set-cookie')).toBeNull();
  });
});

describe('the same links for a real reader (no admin flag)', () => {
  it('still save, confirm and fill in as before', async () => {
    await austin(req(`/api/subscribers/${ID}/austin`, { body: JSON.stringify({ local: true }) }, false), params);
    expect(db.setAustinLocal).toHaveBeenCalledWith(ID, true);
    await resubscribeRoute(req(`/api/subscribers/${ID}/resubscribe`, {}, false), params);
    expect(resubscribe).toHaveBeenCalledWith(ID);
    await checkout(req('/api/year-ahead/checkout', {
      body: new URLSearchParams({ guided: 'no', s: ID }),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }, false));
    expect(createYearAheadCheckout).toHaveBeenCalledWith(expect.objectContaining({ subscriber: { id: ID, email: 'reader@example.com' } }));
    await unsubscribe(req('/api/unsubscribe?token=tok', { method: 'GET' }, false));
    expect(db.updateEmailStatus).toHaveBeenCalledWith(ID, 'unsubscribed');
    const res = await guideBuy(req(`/guide/buy?s=${ID}`, { method: 'GET' }, false));
    expect(res.headers.get('location')).toContain('client_reference_id=');
  });
});
