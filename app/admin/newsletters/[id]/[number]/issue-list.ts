import { getAdminPassword } from '@/lib/admin-client-auth';
import { issueWebUrl } from '@/lib/newsletter/issue-link';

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

/** One choice in the link box's "Link to an issue" picker. */
export interface IssueLinkOption {
  label: string;
  /** The issue's plain web address; replaceIssueLinks() upgrades it at send time */
  url: string;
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
