import { describe, it, expect, vi, beforeAll } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('next/font/google', () => ({ League_Gothic: () => ({ className: 'league-gothic' }) }));

describe('Soulpreneur speaker thank-you', () => {
  beforeAll(() => {
    vi.stubEnv('NEXT_PUBLIC_BUY_URL_GUIDED', 'https://buy.stripe.com/test_guided');
    vi.stubEnv('NEXT_PUBLIC_SCHEDULE_URL_GUIDED', 'https://calendar.google.com/schedule');
    vi.resetModules();
  });

  async function render() {
    const { default: SpeakerThanks } = await import('@/app/(public)/thank-you/soulpreneur-speaker/speaker-thanks');
    return renderToStaticMarkup(<SpeakerThanks />);
  }

  it('thanks them for being a guest host', async () => {
    expect(await render()).toContain('Thank you for being a guest host');
  });

  it("links to Guided's checkout with the guest-host code filled in", async () => {
    expect(await render()).toContain('href="https://buy.stripe.com/test_guided?prefilled_promo_code=THANKYOUSOULPRENEUR"');
  });

  it('names the code in case checkout does not fill it in', async () => {
    expect(await render()).toContain('<strong>THANKYOUSOULPRENEUR</strong>');
  });

  it("describes the session in Guided's own words", async () => {
    const { findOffer } = await import('@/lib/offers');
    expect(await render()).toContain(findOffer('guided')!.description);
  });
});
