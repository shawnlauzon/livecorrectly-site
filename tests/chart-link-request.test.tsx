import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChartLinkRequest from '@/components/chart-link-request';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

describe('ChartLinkRequest', () => {
  it('starts as a link that opens the form', () => {
    const html = renderToStaticMarkup(<ChartLinkRequest location="x" />);
    expect(html).not.toContain('type="email"');
    expect(html).toContain('Email me my link');
  });

  it('with alwaysOpen, renders the email field and button immediately', () => {
    const html = renderToStaticMarkup(<ChartLinkRequest location="x" alwaysOpen leadMagnetSlug="get-clients" />);
    expect(html).toContain('type="email"');
    expect(html).toContain('Send link');
  });
});
