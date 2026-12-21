import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/components/site-nav', () => ({ default: () => null }));
vi.mock('@/components/site-footer', () => ({ default: () => null }));
vi.mock('@/components/chart-form', () => ({
  default: ({ returnTo }: { returnTo?: unknown }) => <i data-chart-form={JSON.stringify(returnTo ?? null)} />,
}));

import SignUpPage, { metadata } from '@/app/(public)/sign-up/page';
import { SIGN_UP_COPY } from '@/app/(public)/sign-up/copy';
import { RESERVED_SLUGS } from '@/lib/newsletter/lead-magnet-slug';

const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(await SignUpPage({ searchParams: Promise.resolve(query) }));

describe('/sign-up', () => {
  it('sends a new sign-up back to the page that sent them (?for=)', async () => {
    const html = await render({ for: 'soulpreneur-speaker' });
    expect(html).toContain(SIGN_UP_COPY.introFor('your free Level 1 session'));
    expect(html).toContain(
      'data-chart-form="{&quot;slug&quot;:&quot;soulpreneur-speaker&quot;,&quot;path&quot;:&quot;/thank-you/soulpreneur-speaker&quot;}"',
    );
  });

  it('is an ordinary sign-up without a known page to go back to', async () => {
    for (const html of [await render(), await render({ for: 'https://evil.example' })]) {
      expect(html).toContain(SIGN_UP_COPY.intro);
      expect(html).toContain('data-chart-form="null"');
    }
  });

  it('stays out of search results, at an address no lead magnet can take', () => {
    expect(metadata.robots).toMatchObject({ index: false });
    expect(RESERVED_SLUGS.has('sign-up')).toBe(true);
  });
});
