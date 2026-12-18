import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const { getRememberedSubscriberId } = vi.hoisted(() => ({ getRememberedSubscriberId: vi.fn() }));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import SiteNav from '@/components/site-nav';

describe('SiteNav variant="logo"', () => {
  it('shows only the Live Correctly logo, linking home', async () => {
    getRememberedSubscriberId.mockResolvedValue('123e4567-e89b-42d3-a456-426614174000');
    const html = renderToStaticMarkup(await SiteNav({ variant: 'logo' }));
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*><img[^>]*><span>Live <em[^>]*>Correctly<\/em><\/span><\/a>/);
    expect(html).not.toContain('<nav');
    expect(html).not.toContain('Work with me');
    expect(html).not.toContain('newsletter');
  });

  it('the header shows its logo before "Live Correctly", on every page', async () => {
    getRememberedSubscriberId.mockResolvedValue(null);
    for (const variant of ['landing', 'back', 'logo'] as const) {
      const html = renderToStaticMarkup(await SiteNav({ variant }));
      const img = html.match(/<a[^>]*href="\/"[^>]*>(<img[^>]*>)<span>Live /)?.[1];
      expect(img, variant).toBeDefined();
      expect(img).toContain('site-nav-logo');
      // Decorative: the link already says "Live Correctly"
      expect(img).toContain('alt=""');
    }
  });
});
