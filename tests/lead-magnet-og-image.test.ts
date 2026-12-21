// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import fakeResponse from '@/public/fake-mmi-response.json';

vi.mock('@/lib/db', () => ({ getLeadMagnetBySlug: vi.fn(), getSubscriberById: vi.fn() }));
vi.mock('@/lib/og-image', () => ({
  OG_SIZE: { width: 1200, height: 627 },
  renderOgImage: vi.fn(async (heading: string, options?: { forName?: string; photo?: string }) =>
    new Response(JSON.stringify({ heading, ...options }))),
}));

import { getLeadMagnetBySlug, getSubscriberById } from '@/lib/db';
import { GET } from '@/app/api/lead-magnet-image/[slug]/route';

const ID = '11111111-1111-4111-8111-111111111111';
const get = async (query = '') => {
  const res = await GET(
    new NextRequest(`https://www.livecorrectly.com/api/lead-magnet-image/attract-clients${query}`),
    { params: Promise.resolve({ slug: 'attract-clients' }) },
  );
  return res.status === 200 ? res.json() : res.status;
};
const withMetadata = (metadata: Record<string, string>) =>
  vi.mocked(getLeadMagnetBySlug).mockResolvedValue({ subject: 'Your guide', slug: 'attract-clients', metadata } as never);

describe("a lead magnet's link-preview image", () => {
  beforeEach(() => {
    vi.mocked(getLeadMagnetBySlug).mockReset();
    vi.mocked(getSubscriberById).mockReset().mockResolvedValue(
      { id: ID, first_name: 'Jane', last_name: 'Doe', email_status: 'active', chart: fakeResponse } as never,
    );
    withMetadata({});
  });

  it('is the title alone for the plain address', async () => {
    expect(await get()).toEqual({ heading: 'Your guide' });
  });

  it("names the reader on a reader's own link, as the page does", async () => {
    expect(await get(`?s=${ID}`)).toEqual({ heading: 'Your guide', forName: 'Jane Doe' });
  });

  it('names nobody for an unknown or malformed id', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(null);
    expect(await get(`?s=${ID}`)).toEqual({ heading: 'Your guide' });
    expect(await get('?s=nope')).toEqual({ heading: 'Your guide' });
  });

  it('shows its image beside the title when it has one uploaded in the editor', async () => {
    withMetadata({ image: 'https://www.livecorrectly.com/i/newsletter/cover.jpg' });
    expect(await get(`?s=${ID}`)).toEqual({
      heading: 'Your guide', forName: 'Jane Doe', photo: 'https://www.livecorrectly.com/i/newsletter/cover.jpg',
    });
    withMetadata({ image: 'https://example.com/i/cover.jpg' });
    expect(await get()).toEqual({ heading: 'Your guide' });
  });

  it('is not found for a slug that is no lead magnet', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue(null);
    expect(await get()).toBe(404);
  });
});
