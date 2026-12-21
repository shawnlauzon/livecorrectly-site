import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fakeResponse from '@/public/fake-mmi-response.json';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('next/font/google', () => ({ League_Gothic: () => ({ className: 'league-gothic' }) }));
vi.mock('@/components/site-nav', () => ({ default: () => null }));
vi.mock('@/components/site-footer', () => ({ default: () => null }));
vi.mock('@/components/remember-subscriber', () => ({ default: ({ id }: { id: string }) => <i data-remember={id} /> }));

const { getSubscriberById, getRememberedSubscriberId, isAdminBrowser } = vi.hoisted(() => ({
  getSubscriberById: vi.fn(),
  getRememberedSubscriberId: vi.fn(),
  isAdminBrowser: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getSubscriberById }));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId }));
vi.mock('@/lib/admin-marker-server', () => ({ isAdminBrowser }));

const ID = '11111111-1111-4111-8111-111111111111';
const SUBSCRIBER = { id: ID, first_name: 'Pat', last_name: null, email_status: 'active', chart: fakeResponse };
const CHECKOUT = 'https://buy.stripe.com/test_guided?prefilled_promo_code=THANKYOUSOULPRENEUR';

async function renderPage(query: Record<string, string> = {}) {
  const { default: Page } = await import('@/app/(public)/thank-you/soulpreneur-speaker/page');
  return renderToStaticMarkup(await Page({ searchParams: Promise.resolve(query) }));
}

describe('Soulpreneur speaker thank-you', () => {
  beforeAll(() => {
    vi.stubEnv('NEXT_PUBLIC_BUY_URL_GUIDED', 'https://buy.stripe.com/test_guided');
    vi.stubEnv('NEXT_PUBLIC_SCHEDULE_URL_GUIDED', 'https://calendar.google.com/schedule');
    vi.resetModules();
  });

  beforeEach(() => {
    getSubscriberById.mockReset().mockImplementation(async (id: string) => (id === ID ? SUBSCRIBER : null));
    getRememberedSubscriberId.mockReset().mockResolvedValue(null);
    isAdminBrowser.mockReset().mockResolvedValue(false);
  });

  it('thanks them for being a guest host, in Level 1’s own words, whoever they are', async () => {
    const { findOffer } = await import('@/lib/offers');
    for (const html of [await renderPage(), await renderPage({ s: ID })]) {
      expect(html).toContain('Thank you for being a guest host');
      expect(html).toContain(findOffer('guided')!.description);
    }
  });

  describe('someone it doesn’t know', () => {
    it('is sent to sign up, or to have their link emailed, before anything else: no checkout', async () => {
      const html = await renderPage();
      expect(html).not.toContain('buy.stripe.com');
      expect(html).not.toContain('THANKYOUSOULPRENEUR');
      expect(html).not.toContain('<form');
      expect(html).toContain('href="/sign-up?for=soulpreneur-speaker"');
      expect(html).toContain('href="/magic-link?for=soulpreneur-speaker"');
    });

    it('treats an id that isn’t a subscriber as unknown', async () => {
      const html = await renderPage({ s: '22222222-2222-4222-8222-222222222222' });
      expect(html).not.toContain('buy.stripe.com');
      expect(html).toContain('href="/sign-up?for=soulpreneur-speaker"');
    });
  });

  describe('someone signed up', () => {
    it('from their emailed link: the checkout with the code filled in, attributed to them, and remembers the browser', async () => {
      const html = await renderPage({ s: ID });
      expect(html).toContain(
        `href="https://buy.stripe.com/test_guided?client_reference_id=${ID}&amp;prefilled_promo_code=THANKYOUSOULPRENEUR"`,
      );
      expect(html).toContain('<strong>THANKYOUSOULPRENEUR</strong>');
      expect(html).toContain(`data-remember="${ID}"`);
      expect(html).not.toContain('/sign-up');
    });

    it('on a browser that remembers them: the checkout, without remembering again', async () => {
      getRememberedSubscriberId.mockResolvedValue(ID);
      const html = await renderPage();
      expect(html).toContain('Book your free session');
      expect(html).not.toContain('data-remember');
    });

    it('in the admin browser: the checkout, not attributed to the reader', async () => {
      isAdminBrowser.mockResolvedValue(true);
      const html = await renderPage({ s: ID });
      expect(html).toContain(`href="${CHECKOUT}"`);
    });
  });
});
