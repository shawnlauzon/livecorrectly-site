import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { issueLinkOptions, type EditorIssue } from '@/app/admin/newsletters/[id]/[number]/issue-list';
import { issueWebUrl, replaceIssueLinks } from '@/lib/newsletter/issue-link';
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
