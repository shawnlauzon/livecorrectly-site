// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { track } from '@/lib/analytics';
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
    const html = renderToStaticMarkup(<ChartLinkRequest location="x" alwaysOpen leadMagnetSlug="attract-clients" />);
    expect(html).toContain('type="email"');
    expect(html).toContain('Send link');
  });
});

describe('ChartLinkRequest sending', () => {
  const actEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const originalActEnv = actEnv.IS_REACT_ACT_ENVIRONMENT;
  let mounted: { root: Root; container: HTMLElement } | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    actEnv.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  afterEach(() => {
    if (mounted) {
      const { root, container } = mounted;
      act(() => root.unmount());
      container.remove();
      mounted = undefined;
    }
    vi.unstubAllGlobals();
    actEnv.IS_REACT_ACT_ENVIRONMENT = originalActEnv;
  });

  async function sendWith(props: { leadMagnetSlug?: string }) {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounted = { root, container };
    await act(async () => {
      root.render(<ChartLinkRequest location="lead_magnet" email="pat@example.com" {...props} />);
    });
    await act(async () => {
      container.querySelector('button')!.click();
    });
  }

  it('sends leadMagnetSlug in the body and tags the event with page', async () => {
    await sendWith({ leadMagnetSlug: 'attract-clients' });
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body).toMatchObject({ email: 'pat@example.com', leadMagnetSlug: 'attract-clients' });
    expect(track).toHaveBeenCalledWith('chart_link_request', { location: 'lead_magnet', page: 'attract-clients' });
  });

  it('omits page without a lead magnet', async () => {
    await sendWith({});
    expect(vi.mocked(track).mock.calls[0][1]).toStrictEqual({ location: 'lead_magnet' });
  });
});
