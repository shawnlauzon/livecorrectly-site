import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/components/site-nav', () => ({
  default: ({ variant }: { variant?: string }) => <header data-site-nav={variant ?? 'landing'} />,
}));
vi.mock('@/components/site-footer', () => ({ default: () => null }));
vi.mock('@/components/remember-subscriber', () => ({ default: ({ id }: { id: string }) => <i data-remember={id} /> }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const { getSubscriberById, getRememberedSubscriberId, getYearAheadPrices } = vi.hoisted(() => ({
  getSubscriberById: vi.fn(),
  getRememberedSubscriberId: vi.fn(),
  getYearAheadPrices: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getSubscriberById }));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId }));
vi.mock('@/lib/year-ahead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/year-ahead')>()),
  getYearAheadPrices,
}));

import OfferPage from '@/app/(public)/year-ahead/page';
import { findOffer } from '@/lib/offers';
import AddOnPage from '@/app/(public)/year-ahead/add-on/page';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const render = async (Page: typeof OfferPage, params: Record<string, string>) =>
  renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  getSubscriberById.mockReset();
  getSubscriberById.mockImplementation(async (id: string) => (id === ID ? { id: ID } : null));
  getRememberedSubscriberId.mockReset();
  getRememberedSubscriberId.mockResolvedValue(null);
  getYearAheadPrices.mockResolvedValue({ yearAhead: 197, guided: 47 });
});

describe('/year-ahead', () => {
  it('has the logo but no site navigation (a buy page)', async () => {
    expect(await render(OfferPage, { s: ID })).toContain('data-site-nav="logo"');
  });

  it('shows the Stripe price against the regular (/work-with-me) one', async () => {
    expect(findOffer('year-ahead')?.price).toBe(297);
    expect(await render(OfferPage, {})).toContain('$197 (normally $297)');
  });

  it('a reader from the newsletter link is remembered and carried to the add-on page', async () => {
    const html = await render(OfferPage, { s: ID });
    expect(html).toContain(`data-remember="${ID}"`);
    expect(html).toContain(`href="/year-ahead/add-on?s=${ID}"`);
  });

  it('a remembered reader is carried along but not re-remembered', async () => {
    getRememberedSubscriberId.mockResolvedValue(ID);
    const html = await render(OfferPage, {});
    expect(html).not.toContain('data-remember');
    expect(html).toContain(`href="/year-ahead/add-on?s=${ID}"`);
  });

  it('an unknown visitor goes to the plain add-on page', async () => {
    expect(await render(OfferPage, { s: 'not-an-id' })).toContain('href="/year-ahead/add-on"');
  });
});

describe('/year-ahead/add-on', () => {
  it('has the logo but no site navigation (a buy page)', async () => {
    expect(await render(AddOnPage, { s: ID })).toContain('data-site-nav="logo"');
  });

  it('offers Guided at the Stripe price against its regular price', async () => {
    expect(await render(AddOnPage, {})).toContain('$47 (normally $97)');
  });

  it('posts both choices to checkout, with the reader id', async () => {
    const html = await render(AddOnPage, { s: ID });
    expect(html).toContain('action="/api/year-ahead/checkout"');
    expect(html).toContain(`name="s" value="${ID}"`);
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    expect(buttons.filter((b) => b.includes('name="guided"')).map((b) => b.match(/value="(\w+)"/)?.[1])).toEqual(['yes', 'no']);
  });

  it('shows an error after a failed checkout', async () => {
    expect(await render(AddOnPage, { error: 'checkout' })).toContain('role="alert"');
    expect(await render(AddOnPage, {})).not.toContain('role="alert"');
  });
});
