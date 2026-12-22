import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SiteFooter from '@/components/site-footer';

describe('the site footer', () => {
  it('carries the copyright', () => {
    expect(renderToStaticMarkup(<SiteFooter />)).toContain('© 2026 Live Correctly LLC');
  });
});
