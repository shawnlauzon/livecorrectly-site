import { getAdminPassword } from '@/lib/admin-client-auth';
import { issueWebUrl, leadMagnetWebUrl } from '@/lib/newsletter/issue-link';
import { LIBRARY_URL_VAR } from '@/lib/newsletter/library-block';
import { LOCAL_URL_VAR } from '@/lib/newsletter/local-link';
import { YEAR_AHEAD_URL_VAR } from '@/lib/newsletter/year-ahead-link';
import type { PlaceableLeadMagnet } from './lead-magnet-list';

/** A newsletter issue as the editor's pickers list it (GET /api/admin/newsletters/issues). */
export interface EditorIssue {
  number: number;
  subject: string;
  oneOff: boolean;
  /** Web slug, or null when the issue is email-only */
  slug: string | null;
}

// Shared by every picker on the page, fetched on demand
let issueCache: EditorIssue[] | null = null;
let issueFetchPromise: Promise<EditorIssue[]> | null = null;

/** The issues if they've already been fetched, for a first render without a flash. */
export function getCachedNewsletterIssues(): EditorIssue[] | null {
  return issueCache;
}

/** Lazily fetch newsletter issues (cached for the page lifetime). */
export function fetchNewsletterIssues(): Promise<EditorIssue[]> {
  if (issueCache) return Promise.resolve(issueCache);
  if (issueFetchPromise) return issueFetchPromise;

  issueFetchPromise = (async () => {
    try {
      const pwd = getAdminPassword();
      if (!pwd) return [];
      const res = await fetch('/api/admin/newsletters/issues', {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      if (!res.ok) return [];
      const data = await res.json();
      issueCache = data.issues ?? [];
      return issueCache!;
    } catch {
      // Non-critical — dropdown will be empty
      return [];
    } finally {
      issueFetchPromise = null;
    }
  })();

  return issueFetchPromise;
}

/** One choice in the link box's "Link to a page" picker. */
export interface IssueLinkOption {
  label: string;
  /** The page's plain web address or link variable; each becomes the reader's own at send time */
  url: string;
  /** A path on the reader's design page ("Relative to chart page") */
  relative?: boolean;
}

/** A group of choices in the picker. */
export interface PageLinkGroup {
  label: string;
  options: IssueLinkOption[];
}

/**
 * The site's own pages a link can go to, each the reader's own in email:
 * their design (a relative link), and the pages behind the link variables
 * (replaceLibraryUrl(), replaceLocalUrl(), replaceYearAheadUrl()).
 */
export const SITE_PAGE_OPTIONS: IssueLinkOption[] = [
  { label: 'Their design', url: '/', relative: true },
  { label: 'Newsletter library', url: `{{${LIBRARY_URL_VAR}}}` },
  { label: 'Are you in Austin?', url: `{{${LOCAL_URL_VAR}}}` },
  { label: 'Your year ahead', url: `{{${YEAR_AHEAD_URL_VAR}}}` },
];

/**
 * Everything the picker offers: the site's pages, the lead magnets (their
 * plain address; replaceIssueLinks() makes it the reader's own in email) and
 * the issues on the web. An empty group is left out.
 */
export function pageLinkGroups(
  issues: EditorIssue[],
  leadMagnets: PlaceableLeadMagnet[],
  currentNumber: number,
): PageLinkGroup[] {
  const groups: PageLinkGroup[] = [
    { label: 'Pages', options: SITE_PAGE_OPTIONS },
    {
      label: 'Lead magnets',
      options: leadMagnets.map((lm) => ({ label: lm.title, url: leadMagnetWebUrl(lm.slug) })),
    },
    { label: 'Issues', options: issueLinkOptions(issues, currentNumber) },
  ];
  return groups.filter((group) => group.options.length > 0);
}

/**
 * The issues an author can link to: those with a web page, except the one
 * being edited. A one-off is labelled by its subject alone — its number is
 * internal, not a place in the series.
 */
export function issueLinkOptions(issues: EditorIssue[], currentNumber: number): IssueLinkOption[] {
  const options: IssueLinkOption[] = [];
  for (const issue of issues) {
    if (!issue.slug || issue.number === currentNumber) continue;
    options.push({
      label: issue.oneOff ? issue.subject : `${issue.number} · ${issue.subject}`,
      url: issueWebUrl(issue.slug),
    });
  }
  return options;
}
