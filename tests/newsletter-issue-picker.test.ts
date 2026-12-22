import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { issueLinkOptions, pageLinkGroups, SITE_PAGE_OPTIONS, type EditorIssue } from '@/app/admin/newsletters/[id]/[number]/issue-list';
import { issueWebUrl, leadMagnetWebUrl, replaceIssueLinks } from '@/lib/newsletter/issue-link';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { loadAllNewsletterIssues, type RawNewsletterIssue } from '@/lib/newsletter/loader';
import { checkAdminPassword } from '@/lib/admin-auth';
import { WELCOME_SERIES_LENGTH } from '@/lib/email/welcome';
import { GET } from '@/app/api/admin/newsletters/issues/route';

vi.mock('@/lib/admin-auth', () => ({ checkAdminPassword: vi.fn() }));
vi.mock('@/lib/newsletter/loader', () => ({ loadAllNewsletterIssues: vi.fn() }));

const ID = '11111111-2222-3333-4444-555555555555';

const issues: EditorIssue[] = [
  { number: 5, subject: 'Five', oneOff: false, slug: 'five' },
  { number: 6, subject: 'Six', oneOff: false, slug: null },
  { number: 7, subject: 'Seven', oneOff: false, slug: 'seven' },
  { number: 10001, subject: 'Extra', oneOff: true, slug: 'extra' },
];

describe('issueLinkOptions', () => {
  it('offers the issues that have a web page, except the one being edited', () => {
    expect(issueLinkOptions(issues, 7)).toEqual([
      { label: '5 · Five', url: issueWebUrl('five') },
      { label: 'Extra', url: issueWebUrl('extra') },
    ]);
  });

  it('labels a one-off by its subject alone, whatever its number', () => {
    const lowNumbered: EditorIssue = { number: 8, subject: 'Low', oneOff: true, slug: 'low' };
    expect(issueLinkOptions([lowNumbered], 7)).toEqual([{ label: 'Low', url: issueWebUrl('low') }]);
  });

  it('is empty when no other issue is on the web', () => {
    expect(issueLinkOptions(issues.slice(1, 3), 7)).toEqual([]);
  });

  it('offers addresses that are upgraded when the issue is sent', () => {
    const [{ url }] = issueLinkOptions(issues, 7);
    expect(replaceIssueLinks(`<a href="${url}">x</a>`, ID, 7, 'email')).toContain(`/newsletter/five?s=${ID}&`);
  });
});

describe('pageLinkGroups', () => {
  const leadMagnets = [{ slug: 'attract-clients', title: 'Attract clients' }];

  it('offers the site pages, then the lead magnets, then the issues', () => {
    expect(pageLinkGroups(issues, leadMagnets, 7)).toEqual([
      { label: 'Pages', options: SITE_PAGE_OPTIONS },
      { label: 'Lead magnets', options: [{ label: 'Attract clients', url: leadMagnetWebUrl('attract-clients') }] },
      { label: 'Issues', options: issueLinkOptions(issues, 7) },
    ]);
  });

  it('leaves out an empty group', () => {
    expect(pageLinkGroups([], [], 7).map((g) => g.label)).toEqual(['Pages']);
  });

  it("makes every page the reader's own in email", () => {
    const groups = pageLinkGroups(issues, leadMagnets, 7);
    for (const option of groups.flatMap((g) => g.options)) {
      const link = `<a href="${option.url}"${option.relative ? ' data-relative="true"' : ''}>x</a>`;
      const sent = resolveSubscriberLinks(link, { subscriberId: ID, slug: null, newsletterNumber: 7 });
      expect(sent, option.label).toContain(ID);
      expect(sent, option.label).toContain('utm_campaign=newsletter_7');
    }
  });
});

describe('replaceIssueLinks and lead magnets', () => {
  it("makes a link to a lead magnet the reader's own in email, keeping an anchor", () => {
    const html = replaceIssueLinks(`<a href="${leadMagnetWebUrl('attract-clients')}#start">x</a>`, ID, 7, 'email');
    expect(html).toContain(`/attract-clients?s=${ID}&utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_7#start"`);
  });

  it("leaves the site's own pages, files and hand-tagged links alone", () => {
    for (const href of [
      'https://www.livecorrectly.com/work-with-me',
      'https://www.livecorrectly.com/favicon.ico',
      'https://www.livecorrectly.com/attract-clients?utm_source=x',
      'https://example.com/attract-clients',
    ]) {
      const html = `<a href="${href}">x</a>`;
      expect(replaceIssueLinks(html, ID, 7, 'email'), href).toBe(html);
    }
  });

  it('leaves it plain on the web', () => {
    const html = `<a href="${leadMagnetWebUrl('attract-clients')}">x</a>`;
    expect(replaceIssueLinks(html, ID, 7, 'web')).toBe(html);
  });
});

describe('GET /api/admin/newsletters/issues', () => {
  const raw = (number: number, slug: string | null, oneOff = false) =>
    [number, { number, subject: `Subject ${number}`, slug, oneOff } as RawNewsletterIssue] as const;
  const get = (headers: Record<string, string> = {}) =>
    GET(new NextRequest('http://localhost/api/admin/newsletters/issues', { headers }));

  beforeEach(() => {
    vi.mocked(checkAdminPassword).mockImplementation(password => password === 'right');
    vi.mocked(loadAllNewsletterIssues).mockResolvedValue(new Map([
      raw(WELCOME_SERIES_LENGTH, 'welcome'),
      raw(WELCOME_SERIES_LENGTH + 2, null),
      raw(WELCOME_SERIES_LENGTH + 1, 'first'),
      raw(10001, 'extra', true),
    ]));
  });

  it('lists each issue with its slug, in number order, without the welcome series', async () => {
    const res = await get({ authorization: 'Bearer right' });
    expect(res.status).toBe(200);
    expect((await res.json()).issues).toEqual([
      { number: WELCOME_SERIES_LENGTH + 1, subject: `Subject ${WELCOME_SERIES_LENGTH + 1}`, oneOff: false, slug: 'first' },
      { number: WELCOME_SERIES_LENGTH + 2, subject: `Subject ${WELCOME_SERIES_LENGTH + 2}`, oneOff: false, slug: null },
      { number: 10001, subject: 'Subject 10001', oneOff: true, slug: 'extra' },
    ]);
  });

  it('refuses a request with no password', async () => {
    expect((await get()).status).toBe(401);
  });

  it('refuses a wrong password', async () => {
    expect((await get({ authorization: 'Bearer wrong' })).status).toBe(401);
  });
});
