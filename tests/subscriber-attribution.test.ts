import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/db', () => ({
  createSubscriber: vi.fn(),
  advanceEmailSeries: vi.fn(),
  recordEmailSend: vi.fn(),
  getLeadMagnetBySlug: vi.fn(),
}));
vi.mock('@/lib/email/chart-link', () => ({ requestChartLink: vi.fn() }));
vi.mock('@/lib/email/purchase', () => ({ confirmPurchase: vi.fn() }));
vi.mock('@/lib/email/send', () => ({
  sendWelcomeEmail: vi.fn(),
  sendAdminNotification: vi.fn(),
  formatEmailRecipient: vi.fn(),
  buildUnsubscribeUrl: vi.fn(),
}));
vi.mock('@/lib/resend/contacts', () => ({ syncContactToResend: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/hd-chart/parse-for-email', () => ({
  parseChartRecordForEmail: vi.fn(() => ({ type: 'Generator' })),
}));

const subscriber = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'pat@example.com',
  first_name: 'Pat',
  last_name: null,
  next_step: 0, // skips the welcome email and admin notice
  chart: { chart: {} },
};

const base = {
  email: 'pat@example.com',
  first_name: 'Pat',
  birth_input: { date: '1990-01-01', city: 'Austin', country: 'US' },
  chart: { chart: {} },
};

function post(body: unknown) {
  return new NextRequest('http://localhost/api/subscribers', { method: 'POST', body: JSON.stringify(body) });
}

async function load() {
  vi.resetModules();
  const db = await import('@/lib/db');
  const purchase = await import('@/lib/email/purchase');
  const route = await import('@/app/api/subscribers/route');
  vi.mocked(db.createSubscriber).mockResolvedValue(subscriber as never);
  vi.mocked(purchase.confirmPurchase).mockResolvedValue('sent');
  return { db, route };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/subscribers attribution', () => {
  it('stores a landing-page signup as sent', async () => {
    const { db, route } = await load();
    const signup = { page: 'design', utm_source: 'linkedin', utm_medium: 'social', utm_campaign: null, austin_local: true };
    const res = await route.POST(post({ ...base, signup }));
    expect(res.status).toBe(201);
    expect(vi.mocked(db.createSubscriber).mock.calls[0][0].signup).toEqual(signup);
  });

  it('re-cleans values from a client that skipped the form', async () => {
    const { db, route } = await load();
    await route.POST(post({ ...base, signup: { page: 'work', utm_source: '<script>', austin_local: false } }));
    expect(vi.mocked(db.createSubscriber).mock.calls[0][0].signup).toEqual({
      page: 'work',
      utm_source: 'direct',
      utm_medium: null,
      utm_campaign: null,
      austin_local: false,
    });
  });

  it('keeps the rest of the attribution but no page for a slug that is no lead magnet', async () => {
    const { db, route } = await load();
    vi.mocked(db.getLeadMagnetBySlug).mockResolvedValue(null);
    const res = await route.POST(
      post({ ...base, signup: { page: 'no-such-thing', utm_source: 'instagram', austin_local: true } }),
    );
    expect(res.status).toBe(201);
    expect(db.getLeadMagnetBySlug).toHaveBeenCalledWith('no-such-thing');
    expect(vi.mocked(db.createSubscriber).mock.calls[0][0].signup).toEqual({
      page: null,
      utm_source: 'instagram',
      utm_medium: null,
      utm_campaign: null,
      austin_local: true,
    });
    expect(await res.json()).not.toHaveProperty('leadMagnet');
  });

  it('does not look up a landing page as a lead magnet', async () => {
    const { db, route } = await load();
    await route.POST(post({ ...base, signup: { page: 'work' } }));
    expect(db.getLeadMagnetBySlug).not.toHaveBeenCalled();
  });

  it('records nothing for a purchase signup', async () => {
    const { db, route } = await load();
    await route.POST(post({ ...base, guide_purchase: { session_id: 'cs_live_a1B2c3' } }));
    expect(vi.mocked(db.createSubscriber).mock.calls[0][0].signup).toBeNull();
  });
});
