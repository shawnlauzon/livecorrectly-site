// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('@/components/chart-form', () => ({ default: () => <form /> }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import SiteLogo from '@/components/site-logo';
import LandingPage from '@/components/landing/landing-page';
import { LANDING } from '@/lib/landing/content';

// The link home holds the logo image (decorative: alt="") and then the words, in that order
const LOGO_LINK = /<a[^>]*data-site-logo[^>]*href="\/"[^>]*><img(?=[^>]*site-logo\.png)(?=[^>]*alt="")[^>]*\/?><span>Live <em[^>]*>Correctly<\/em><\/span><\/a>/;

describe('SiteLogo', () => {
  it('is the logo then "Live Correctly", linking home', () => {
    expect(renderToStaticMarkup(<SiteLogo />)).toMatch(LOGO_LINK);
  });

  it('is in the landing pages\' header', () => {
    const html = renderToStaticMarkup(<LandingPage content={LANDING.design} sendDay="Wednesday" />);
    expect(html.match(/<header[\s\S]*?<\/header>/)?.[0]).toMatch(LOGO_LINK);
  });
});

// One logo component: no page or component draws the wordmark itself
describe('the wordmark', () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : path.endsWith('.tsx') ? [path] : [];
    });
  }

  it('is drawn only by components/site-logo.tsx', () => {
    const drawers = [...files('app'), ...files('components')].filter((path) =>
      /Live\s*<(em|span)\b[^>]*>\s*Correctly/.test(readFileSync(path, 'utf8')),
    );
    expect(drawers).toEqual([join('components', 'site-logo.tsx')]);
  });
});
