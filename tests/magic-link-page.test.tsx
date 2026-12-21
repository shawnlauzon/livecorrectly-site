import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('@/components/site-nav', () => ({ default: () => null }));
vi.mock('@/components/site-footer', () => ({ default: () => null }));

import MagicLinkPage, { metadata } from '@/app/(public)/magic-link/page';
import { MAGIC_LINK_COPY } from '@/app/(public)/magic-link/copy';
import { RESERVED_SLUGS } from '@/lib/newsletter/lead-magnet-slug';

const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(await MagicLinkPage({ searchParams: Promise.resolve(query) }));

describe('/magic-link', () => {
  it('asks for the email at once, to send the link to their design', async () => {
    const html = await render();
    expect(html).toContain(MAGIC_LINK_COPY.heading);
    expect(html).toMatch(/<input[^>]*type="email"/);
  });

  it('adds the link back to a page that sent them (?for=), and only a known one', async () => {
    expect(await render({ for: 'soulpreneur-speaker' })).toContain(
      MAGIC_LINK_COPY.introFor('your free Level 1 session'),
    );
    expect(await render({ for: 'nope' })).toContain(MAGIC_LINK_COPY.intro);
  });

  it('stays out of search results', () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it('is an address no lead magnet can take', () => {
    expect(RESERVED_SLUGS.has('magic-link')).toBe(true);
  });
});
