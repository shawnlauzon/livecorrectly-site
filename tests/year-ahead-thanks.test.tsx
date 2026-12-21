import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/components/site-nav', () => ({ default: () => null }));
vi.mock('@/components/site-footer', () => ({ default: () => null }));
vi.mock('@/components/purchase-report', () => ({
  default: ({ item, offerId }: { item: { price: number }; offerId?: string }) => (
    <i data-purchase data-price={item.price} data-offer={offerId} />
  ),
}));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const { getSubscriberById, getRememberedSubscriberId, getYearAheadPurchase } = vi.hoisted(() => ({
  getSubscriberById: vi.fn(),
  getRememberedSubscriberId: vi.fn(),
  getYearAheadPurchase: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getSubscriberById }));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId }));
vi.mock('@/lib/year-ahead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/year-ahead')>()),
  getYearAheadPurchase,
}));
vi.mock('@/components/chart-form', () => ({
  default: ({ purchase }: { purchase?: unknown }) => <i data-chart-form data-purchase-prop={JSON.stringify(purchase)} />,
}));
vi.mock('@/components/remember-subscriber', () => ({ default: () => <i data-remember /> }));

const SUB_ID = '123e4567-e89b-42d3-a456-426614174000';
const SESSION = 'cs_test_abc123';
const YEAR = 'https://calendar.app.google/year';
const GUIDED = 'https://calendar.app.google/guided';

async function renderPage(params: Record<string, string | undefined>) {
  vi.stubEnv('NEXT_PUBLIC_SCHEDULE_URL_YEAR_AHEAD', YEAR);
  vi.stubEnv('NEXT_PUBLIC_SCHEDULE_URL_GUIDED', GUIDED);
  vi.stubEnv('NEXT_PUBLIC_BUY_URL_GUIDED', 'https://buy.stripe.com/test');
  vi.resetModules();
  const { default: Page } = await import('@/app/(public)/work-with-me/thanks/page');
  return renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));
}

beforeEach(() => {
  getSubscriberById.mockReset();
  getRememberedSubscriberId.mockReset();
  getYearAheadPurchase.mockReset();
  getSubscriberById.mockImplementation(async (id: string) => (id === SUB_ID ? { id: SUB_ID } : null));
  getRememberedSubscriberId.mockResolvedValue(null);
  redirect.mockImplementation((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const params = (extra: Record<string, string> = {}) => ({ offer: 'year-ahead', session_id: SESSION, s: SUB_ID, ...extra });

describe('/work-with-me/thanks?offer=year-ahead', () => {
  it('looks the order up in Stripe', async () => {
    getYearAheadPurchase.mockResolvedValue({ paid: true, guided: false, amountTotal: 247 });
    await renderPage(params());
    expect(getYearAheadPurchase).toHaveBeenCalledWith(SESSION);
  });

  it('without the add-on: only the year-ahead booking link', async () => {
    getYearAheadPurchase.mockResolvedValue({ paid: true, guided: false, amountTotal: 247 });
    const html = await renderPage(params());
    expect(html).toContain(`href="${YEAR}"`);
    expect(html).not.toContain(`href="${GUIDED}"`);
  });

  it('with the Guided add-on: both links, Guided first, and says to book Guided first', async () => {
    getYearAheadPurchase.mockResolvedValue({ paid: true, guided: true, amountTotal: 294 });
    const html = await renderPage(params());
    expect(html.indexOf(`href="${GUIDED}"`)).toBeGreaterThan(-1);
    expect(html.indexOf(`href="${GUIDED}"`)).toBeLessThan(html.indexOf(`href="${YEAR}"`));
    expect(html).toMatch(/Book (your )?Level 1 (session )?first/i);
  });

  it('reports the purchase at what Stripe charged', async () => {
    getYearAheadPurchase.mockResolvedValue({ paid: true, guided: true, amountTotal: 294 });
    const html = await renderPage(params());
    expect(html).toContain('data-price="294"');
    expect(html).toContain('data-offer="year-ahead"');
  });

  it('when Stripe cannot be reached: still the year-ahead link, and says Shawn will email', async () => {
    getYearAheadPurchase.mockResolvedValue(null);
    const html = await renderPage(params());
    expect(html).toContain(`href="${YEAR}"`);
    expect(html).toMatch(/I&#x27;ll email you|I’ll email you/);
    expect(html).not.toContain('data-purchase');
  });

  it('an unknown buyer gets the booking link and the birth-details form', async () => {
    getYearAheadPurchase.mockResolvedValue({ paid: true, guided: false, amountTotal: 247 });
    const html = await renderPage({ offer: 'year-ahead', session_id: SESSION });
    expect(html).toContain(`href="${YEAR}"`);
    expect(html).toContain('data-chart-form');
  });

  it('without a session id it is a stray visit', async () => {
    await expect(renderPage({ offer: 'year-ahead' })).rejects.toThrow('REDIRECT:/work-with-me');
  });
});
