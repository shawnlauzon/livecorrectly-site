import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';

vi.mock('@/lib/db', () => ({
  getNewsletterSendDates: vi.fn(),
  getNewsletterEngagement: vi.fn(),
}));
vi.mock('@/lib/newsletter/loader', () => ({
  loadAllNewsletterIssues: vi.fn(),
}));

import { getNewsletterSendDates, getNewsletterEngagement } from '@/lib/db';
import { loadAllNewsletterIssues } from '@/lib/newsletter/loader';
import { getWebNewsletter, getWebNewsletters, getSlugRedirects } from '@/lib/newsletter/web';

const issue: RawNewsletterIssue = {
  number: 3,
  newsletterId: 1,
  subject: 'Issue three',
  preview: '',
  slug: 'issue-three',
  description: '',
  oldSlugs: [],
  rawPs: [],
  bodyJson: {},
  bodyHtml: "<p>Hey {{ first_name | default: 'there' }},</p>",
  liquidSectionMap: null,
  oneOff: false,
  leadMagnet: false,
  metadata: {},
  updatedAt: '2026-09-29T00:00:00.000Z',
  createdAt: '2026-09-29T00:00:00.000Z',
};

describe('getWebNewsletter reader personalization', () => {
  beforeEach(() => {
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue]]));
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([[3, '2026-09-30T13:00:00.000Z']]));
    vi.mocked(getNewsletterEngagement).mockResolvedValue(new Map());
  });

  it("greets a known subscriber by first name", async () => {
    const result = await getWebNewsletter('issue-three', {
      subscriberId: '00000000-0000-0000-0000-000000000001',
      firstName: 'Shawn',
    });
    expect(result?.bodyHtml).toBe('<p>Hey Shawn,</p>');
  });

  it('resolves variables in the postscripts', async () => {
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, { ...issue, rawPs: ["See you, {{ first_name | default: 'friend' }}"] }]]));
    const known = await getWebNewsletter('issue-three', { subscriberId: '00000000-0000-0000-0000-000000000001', firstName: 'Shawn' });
    expect(known?.ps).toEqual(['See you, Shawn']);
    const anonymous = await getWebNewsletter('issue-three');
    expect(anonymous?.ps).toEqual(['See you, friend']);
  });

  it("falls back to the default without a subscriber", async () => {
    const result = await getWebNewsletter('issue-three');
    expect(result?.bodyHtml).toBe('<p>Hey there,</p>');
  });
});

describe('one-off issues', () => {
  const oneOff: RawNewsletterIssue = {
    ...issue,
    number: 10001,
    slug: 'one-off',
    oldSlugs: ['old-one-off'],
    oneOff: true,
  };

  beforeEach(() => {
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue], [10001, oneOff]]));
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([
      [3, '2026-09-30T13:00:00.000Z'],
      [10001, '2026-10-01T13:00:00.000Z'],
    ]));
    vi.mocked(getNewsletterEngagement).mockResolvedValue(new Map());
  });

  it('with a slug are listed in the library by send date', async () => {
    const later: RawNewsletterIssue = { ...issue, number: 4, slug: 'issue-four', subject: 'Issue four' };
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue], [4, later], [10001, oneOff]]));
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([
      [3, '2026-09-30T13:00:00.000Z'],
      [10001, '2026-10-01T13:00:00.000Z'],
      [4, '2026-10-07T13:00:00.000Z'],
    ]));
    const all = await getWebNewsletters();
    expect(all.map(n => n.number)).toEqual([4, 10001, 3]);
  });

  it('sent after every series issue are listed first', async () => {
    const all = await getWebNewsletters();
    expect(all.map(n => n.number)).toEqual([10001, 3]);
  });

  it('keep series issues in number order whatever their send dates', async () => {
    const later: RawNewsletterIssue = { ...issue, number: 4, slug: 'issue-four' };
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue], [4, later]]));
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([
      [3, '2026-10-07T13:00:00.000Z'],
      [4, '2026-09-30T13:00:00.000Z'],
    ]));
    const all = await getWebNewsletters();
    expect(all.map(n => n.number)).toEqual([4, 3]);
  });

  it('without a slug are email-only', async () => {
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue], [10001, { ...oneOff, slug: null }]]));
    const all = await getWebNewsletters();
    expect(all.map(n => n.number)).toEqual([3]);
  });

  it('with a slug have a web page once sent', async () => {
    expect((await getWebNewsletter('one-off'))?.number).toBe(10001);
  });

  it('have no web page before they are sent', async () => {
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([[3, '2026-09-30T13:00:00.000Z']]));
    expect(await getWebNewsletter('one-off')).toBeNull();
  });

  it('redirect their old slugs', async () => {
    expect((await getSlugRedirects()).get('old-one-off')).toBe('one-off');
  });
});

describe('the issue thumbnail', () => {
  beforeEach(() => {
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([[3, '2026-09-30T13:00:00.000Z']]));
    vi.mocked(getNewsletterEngagement).mockResolvedValue(new Map());
  });

  const thumbnailOf = async (bodyHtml: string) => {
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, { ...issue, bodyHtml }]]));
    return (await getWebNewsletter('issue-three'))?.thumbnailUrl;
  };

  it('is a lead magnet placed before any other image (its plain address’s image)', async () => {
    const thumb = await thumbnailOf(
      '<p>Hi</p><p>\n  [[lead-magnet attract-clients|Guide]]\n</p><img src="https://www.livecorrectly.com/i/a.jpg" />',
    );
    expect(thumb).toBe('/api/lead-magnet-image/attract-clients');
  });

  it('is still the first image when that comes before the lead magnet', async () => {
    const thumb = await thumbnailOf(
      '<img src="https://www.livecorrectly.com/i/a.jpg" /><p>[[lead-magnet attract-clients|Guide]]</p>',
    );
    expect(thumb).toBe('https://www.livecorrectly.com/i/a.jpg');
  });
});

describe('draft issues (the admin session)', () => {
  beforeEach(() => {
    const draft = { ...issue, number: 4, slug: 'issue-four', subject: 'Issue four' };
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([[3, issue], [4, draft]]));
    vi.mocked(getNewsletterSendDates).mockResolvedValue(new Map([[3, '2026-09-30T13:00:00.000Z']]));
    vi.mocked(getNewsletterEngagement).mockResolvedValue(new Map());
  });

  it('leaves unsent issues out for everyone else', async () => {
    expect((await getWebNewsletters()).map(n => n.slug)).toEqual(['issue-three']);
    expect(await getWebNewsletter('issue-four')).toBeNull();
  });

  it('shows them to the admin, unpublished', async () => {
    const list = await getWebNewsletters({ includeDrafts: true });
    expect(list.map(n => [n.slug, n.published])).toEqual([['issue-four', false], ['issue-three', true]]);
    expect((await getWebNewsletter('issue-four', {}, { includeDrafts: true }))?.published).toBe(false);
  });
});
