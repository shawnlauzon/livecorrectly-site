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

// Shawn's approved copy (2026-12-17), in order
describe('the funnel copy', () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const inOrder = (html: string, parts: string[]) => {
    let at = -1;
    for (const part of parts) {
      const i = text(html).indexOf(part, at + 1);
      expect(i, part).toBeGreaterThan(at);
      at = i;
    }
  };

  it('/year-ahead: the offer and price come first, then the why and the quote', async () => {
    inOrder(await render(OfferPage, {}), [
      'Your personal year doesn’t start on January 1st. It starts on your birthday, and you start feeling it about three months before.',
      'A 90-minute conversation with me about your coming year, applied to what you’re actually dealing with right now',
      'Your Starter guide, included free, on how you’re designed and how to make decisions that fit you',
      'Your year ahead guide, written for your coming year',
      '$197 (normally $297)',
      'Accept the offer',
      'Free rescheduling up to 24 hours before your session.',
      'You don’t need to have your design figured out first. The Starter guide goes further than the newsletters',
      'Why your birthday, not January',
      'The months before your birthday are often the hardest part of the year.',
      'but you can bring an umbrella.',
      'by making decisions the way you’re designed to.',
      'Honestly, this was my favorite of all of the readings.',
      'Korynn, Human Design teacher',
    ]);
  });

  it('/year-ahead/add-on: one question, why, what Guided is, optional, price, two buttons', async () => {
    inOrder(await render(AddOnPage, {}), [
      'Add a Level 1 session first?',
      'so your year session can spend all its time on your year instead of the basics.',
      'It’s one conversation about one thing that’s stuck: a decision, a way of working, or something that keeps wearing you out.',
      'It happens before your year session.',
      'It’s optional, and you’re set for your year session without it. But many people find the guide overwhelming on its own.',
      '$47 (normally $97)',
      'Add the Level 1 session',
      'Continue without it',
    ]);
  });
});
