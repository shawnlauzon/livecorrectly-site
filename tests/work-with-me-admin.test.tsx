import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/components/site-nav', () => ({ default: () => null }));
vi.mock('@/components/site-footer', () => ({ default: () => null }));
vi.mock('@/components/remember-subscriber', () => ({ default: () => null }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const { getSubscriberById, isAdminBrowser } = vi.hoisted(() => ({
  getSubscriberById: vi.fn(),
  isAdminBrowser: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getSubscriberById }));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId: async () => null }));
vi.mock('@/lib/admin-marker-server', () => ({ isAdminBrowser }));

const ID = '123e4567-e89b-42d3-a456-426614174000';

async function render() {
  vi.stubEnv('NEXT_PUBLIC_BUY_URL_GUIDED', 'https://buy.stripe.com/test_guided');
  vi.stubEnv('NEXT_PUBLIC_SCHEDULE_URL_GUIDED', 'https://calendar.app.google/g');
  vi.resetModules();
  const { default: Page } = await import('@/app/(public)/work-with-me/page');
  return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ s: ID }) }));
}

beforeEach(() => {
  getSubscriberById.mockResolvedValue({ id: ID });
});

describe('/work-with-me buy links from a reader\'s link', () => {
  it('carry the reader for a real reader', async () => {
    isAdminBrowser.mockResolvedValue(false);
    expect(await render()).toContain(`client_reference_id=${ID}`);
  });

  it('carry nobody in the admin browser', async () => {
    isAdminBrowser.mockResolvedValue(true);
    expect(await render()).not.toContain('client_reference_id');
  });
});
