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

const leadMagnet = { slug: 'get-clients', subject: 'How you’re built to get clients' };

const body = {
  email: 'pat@example.com',
  first_name: 'Pat',
  birth_input: { date: '1990-01-01', city: 'Austin', country: 'US' },
  chart: { chart: {} },
  signup: { page: 'get-clients', utm_source: 'direct', austin_local: false },
};

function post(b: unknown) {
  return new NextRequest('http://localhost/api/subscribers', { method: 'POST', body: JSON.stringify(b) });
}

async function load() {
  vi.resetModules();
  const db = await import('@/lib/db');
  const chartLink = await import('@/lib/email/chart-link');
  const route = await import('@/app/api/subscribers/route');
  vi.mocked(db.createSubscriber).mockResolvedValue(subscriber as never);
  vi.mocked(db.getLeadMagnetBySlug).mockResolvedValue(leadMagnet as never);
  vi.mocked(chartLink.requestChartLink).mockResolvedValue('sent');
  return { db, chartLink, route };
}

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('RESEND_API_KEY', 're_test');
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/subscribers from a lead magnet', () => {
  it('saves the slug as the page, emails the lead-magnet link and says so', async () => {
    const { db, chartLink, route } = await load();
    const res = await route.POST(post(body));
    expect(res.status).toBe(201);
    expect(vi.mocked(db.createSubscriber).mock.calls[0][0].signup?.page).toBe('get-clients');
    expect(chartLink.requestChartLink).toHaveBeenCalledWith({
      email: 'pat@example.com',
      leadMagnetSlug: 'get-clients',
    });
    expect(await res.json()).toEqual({ id: subscriber.id, leadMagnet: true });
  });

  it('still succeeds and logs when the email fails to send', async () => {
    const { chartLink, route } = await load();
    vi.mocked(chartLink.requestChartLink).mockResolvedValue('failed');
    const res = await route.POST(post(body));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: subscriber.id, leadMagnet: true });
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('pat@example.com'));
  });

  it('still succeeds and logs when sending throws', async () => {
    const { chartLink, route } = await load();
    vi.mocked(chartLink.requestChartLink).mockRejectedValue(new Error('Resend down'));
    const res = await route.POST(post(body));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: subscriber.id, leadMagnet: true });
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('pat@example.com'), expect.any(Error));
  });

  it('still succeeds without RESEND_API_KEY, sending nothing and logging it', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const { chartLink, route } = await load();
    const res = await route.POST(post(body));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: subscriber.id, leadMagnet: true });
    expect(chartLink.requestChartLink).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('RESEND_API_KEY'));
  });

  it('sends nothing for a slug that is no lead magnet', async () => {
    const { db, chartLink, route } = await load();
    vi.mocked(db.getLeadMagnetBySlug).mockResolvedValue(null);
    const res = await route.POST(post(body));
    expect(res.status).toBe(201);
    expect(chartLink.requestChartLink).not.toHaveBeenCalled();
    expect(await res.json()).toEqual({ id: subscriber.id });
  });

  it('sends nothing for a landing-page signup', async () => {
    const { chartLink, route } = await load();
    await route.POST(post({ ...body, signup: { page: 'design' } }));
    expect(chartLink.requestChartLink).not.toHaveBeenCalled();
  });
});
