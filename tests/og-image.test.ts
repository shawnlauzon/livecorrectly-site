import { describe, it, expect, vi } from 'vitest';
import { existsSync } from 'node:fs';

// next/font only works inside Next's compiler; the layout only needs a class name from it.
vi.mock('next/font/google', () => {
  const font = () => ({ variable: 'font' });
  return { Fraunces: font, Karla: font, Source_Sans_3: font };
});
import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { HOME_HEADING } from '@/lib/home-heading';
import { LANDING } from '@/lib/landing/content';
import { PRODUCTION_URL } from '@/lib/site-url';
import { metadata } from '@/app/layout';
import * as home from '@/app/(public)/(home)/opengraph-image';
import * as homeTwitter from '@/app/(public)/(home)/twitter-image';
import * as work from '@/app/(public)/work/opengraph-image';
import * as workTwitter from '@/app/(public)/work/twitter-image';
import * as design from '@/app/(public)/design/opengraph-image';
import * as designTwitter from '@/app/(public)/design/twitter-image';

describe('link previews', () => {
  it('uses the 1200 × 627 size LinkedIn asks for', () => {
    expect(OG_SIZE).toEqual({ width: 1200, height: 627 });
  });

  it('gives image links the production address and asks for the large Twitter card', () => {
    expect((metadata.metadataBase as URL).href).toBe(new URL(PRODUCTION_URL).href);
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  const cases = [
    ['home', home, homeTwitter, `${HOME_HEADING.first} ${HOME_HEADING.turn}`],
    ['work', work, workTwitter, LANDING.work.heading],
    ['design', design, designTwitter, LANDING.design.heading],
  ] as const;

  for (const [name, og, tw, heading] of cases) {
    it(`${name}: image carries its heading at the right size`, () => {
      for (const mod of [og, tw]) {
        expect(mod.size).toEqual(OG_SIZE);
        expect(mod.contentType).toBe('image/png');
        expect(mod.alt).toBe(heading);
      }
    });
  }

  it('keeps the home image to the home page, so other pages don’t inherit it', () => {
    // An image file in app/(public)/ would apply to every public page (newsletter issues, /privacy…)
    for (const f of ['opengraph-image.tsx', 'twitter-image.tsx']) {
      expect(existsSync(`app/(public)/${f}`)).toBe(false);
    }
  });

  it('renders a PNG', async () => {
    const res = await renderOgImage('Find out what you’re built for at work');
    expect(res.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes.slice(1, 4))).toEqual([0x50, 0x4e, 0x47]); // "PNG"
  });
});
