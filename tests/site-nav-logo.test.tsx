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
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>Live <em[^>]*>Correctly<\/em><\/a>/);
    expect(html).not.toContain('<nav');
    expect(html).not.toContain('Work with me');
    expect(html).not.toContain('newsletter');
  });
});
