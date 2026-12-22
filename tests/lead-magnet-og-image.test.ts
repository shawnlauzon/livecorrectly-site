// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import fakeResponse from '@/public/fake-mmi-response.json';

vi.mock('@/lib/db', () => ({ getLeadMagnetBySlug: vi.fn(), getLeadMagnetByOldSlug: vi.fn(), getSubscriberById: vi.fn() }));
vi.mock('@/lib/og-image', () => ({
  OG_SIZE: { width: 1200, height: 627 },
  renderOgImage: vi.fn(async (heading: string, options?: { subheading?: string; forName?: string; photo?: string }) =>
    new Response(JSON.stringify({ heading, ...options }))),
}));

import { getLeadMagnetByOldSlug, getLeadMagnetBySlug, getSubscriberById } from '@/lib/db';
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
    vi.mocked(getLeadMagnetByOldSlug).mockReset().mockResolvedValue(null);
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

  it("shows the pitch's first paragraph in place of the title, which the preview's text already shows: its first sentence large, the rest smaller", async () => {
    withMetadata({ landingPitch: 'You\'ve read all the books. Tried posting? Every day?\n\nThat\'s what this guide tells you.' });
    expect(await get()).toEqual({ heading: 'You\'ve read all the books.', subheading: 'Tried posting? Every day?' });
    withMetadata({ landingPitch: 'How do you know what works for you?\n\nRead on.' });
    expect(await get()).toEqual({ heading: 'How do you know what works for you?' });
    withMetadata({ landingPitch: 'One line without a full stop' });
    expect(await get()).toEqual({ heading: 'One line without a full stop' });
  });

  it("keeps the title on a reader's own link, with their name under it", async () => {
    withMetadata({ landingPitch: 'You\'ve read all the books.' });
    expect(await get(`?s=${ID}`)).toEqual({ heading: 'Your guide', forName: 'Jane Doe' });
  });

  it('is still drawn at an address the lead magnet was renamed from (issues already sent ask there)', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue(null);
    vi.mocked(getLeadMagnetByOldSlug).mockResolvedValue({ subject: 'Renamed guide', slug: 'new-address', metadata: {} } as never);
    expect(await get()).toEqual({ heading: 'Renamed guide' });
  });

  it('is not found for a slug that is no lead magnet', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue(null);
    expect(await get()).toBe(404);
  });
});
