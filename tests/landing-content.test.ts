import { describe, it, expect } from 'vitest';
import { LANDING, LANDING_PREVIEW_TITLE, howItWorks, landingMetadata } from '@/lib/landing/content';

const FORBIDDEN = /human design|reading|chart|profile/i;

describe('landing content', () => {
  for (const page of ['work', 'design'] as const) {
    it(`${page}: the top of the page avoids the banned words`, () => {
      const c = LANDING[page];
      expect(c.page).toBe(page);
      for (const text of [c.heading, c.opening, ...c.outcomes]) {
        expect(text).not.toMatch(FORBIDDEN);
      }
    });

    it(`${page}: metadata uses the heading and opening; the link preview's title is the free guide's`, () => {
      const m = landingMetadata(page);
      expect(m.title).toBe(`${LANDING[page].heading} — Live Correctly`);
      expect(m.description).toBe(LANDING[page].opening);
      // The preview image shows the home heading, so the title under it says something else
      expect(m.openGraph).toMatchObject({ title: LANDING_PREVIEW_TITLE, description: LANDING[page].opening });
      expect(m.twitter).toMatchObject({ title: LANDING_PREVIEW_TITLE, description: LANDING[page].opening });
    });
  }

  it('names the send day when there is one', () => {
    expect(howItWorks('Wednesday')).toContain('then my weekly letter on Wednesdays. It’s free');
  });

  it('leaves the day out when there is none', () => {
    expect(howItWorks(null)).toContain('then my weekly letter. It’s free');
  });

  it('has the quotes Shawn chose', () => {
    expect(LANDING.work.quote).toEqual({
      text: 'In the last three months of my time there, I’ve connected with more people than I ever did in the last 10 years.',
      name: 'Bi',
      role: 'engineering manager',
    });
    expect(LANDING.design.quote.name).toBe('Korynn');
    expect(LANDING.design.quote.role).toBe('Creative Director');
  });
});
