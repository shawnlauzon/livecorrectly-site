import { PRODUCTION_URL } from '@/lib/site-url';
import { libraryUrl } from './library-block';
import { welcomeWebPath } from '@/lib/email/welcome-web-path';

/**
 * Links from one newsletter issue to another.
 *
 * The author writes an ordinary link to an issue's web page. In email it's
 * upgraded to carry the subscriber id (so the linked issue is personalized)
 * and the email UTMs (so GA4 attributes the visit to the issue that sent it).
 */

/** The plain public address of an issue: what the author links to. */
export function issueWebUrl(slug: string): string {
  return `${PRODUCTION_URL}/newsletter/${slug}`;
}

/**
 * An issue's address as sent in email — the single source for issue links and
 * the "designed" button. `subscriberId` may be a Resend placeholder like
 * `{{{contact.neon_id}}}`; without one the link carries only the UTMs.
 */
export function issueUrl(
  slug: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
): string {
  return trackedEmailUrl(`/newsletter/${slug}`, subscriberId, newsletterNumber);
}

/** A welcome email's web page as linked from an issue in email: same shape as issueUrl(). */
export function welcomeEmailUrl(
  step: number,
  subscriberId: string | undefined,
  newsletterNumber: number,
): string {
  return trackedEmailUrl(welcomeWebPath(step), subscriberId, newsletterNumber);
}

/** A site path with the subscriber (when known) and the issue's email UTMs. */
function trackedEmailUrl(
  path: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
): string {
  const base = `${process.env.APP_URL ?? PRODUCTION_URL}${path}`;
  const utm = `utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`;
  return subscriberId ? `${base}?s=${subscriberId}&${utm}` : `${base}?${utm}`;
}

/** Host of a site origin, lower-cased and without a leading `www.`. */
function bareHost(origin: string): string {
  return new URL(origin).host.toLowerCase().replace(/^www\./, '');
}

/** The site's own hosts (production, plus APP_URL when it differs), without `www.`. */
function ownHosts(): Set<string> {
  const hosts = new Set([bareHost(PRODUCTION_URL)]);
  if (process.env.APP_URL) hosts.add(bareHost(process.env.APP_URL));
  return hosts;
}

/** The address of an `<a>` tag: everything up to the value, the value, the closing quote. */
const LINK_HREF_RE = /(<a\b[^>]*?\bhref=")([^"]*)(")/gi;
/** An absolute http(s) address split into host and the rest. */
const ABSOLUTE_URL_RE = /^https?:\/\/([^/?#]+)(.*)$/i;
/**
 * The newsletter index or one issue, with an optional anchor and no query
 * string. The slug is any single path segment: the editor's slug field is
 * free text, and an issue the picker offers must not go out untracked.
 */
const NEWSLETTER_PATH_RE = /^\/newsletter(?:\/([^/?#]+))?\/?(#.*)?$/;
/** A welcome email's web page (/newsletter/welcome/<step>), with an optional anchor and no query string. */
const WELCOME_PATH_RE = /^\/newsletter\/welcome\/(\d+)\/?(#.*)?$/;

/**
 * Upgrade every link to the newsletter index or to an issue's web page
 * (`/newsletter/<slug>` on the site's own host) to the address email links
 * carry: see issueUrl() and libraryUrl().
 *
 * A link that already has a query string is left exactly as written, so
 * hand-tagged links and already-resolved ones ({{library_url}}, the designed
 * button) are never touched twice. On the web the reader is already on the
 * site, so links stay as typed.
 */
export function replaceIssueLinks(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: 'web' | 'email',
): string {
  if (mode === 'web') return html;
  const hosts = ownHosts();

  return html.replace(LINK_HREF_RE, (match, before: string, href: string, quote: string) => {
    const url = ABSOLUTE_URL_RE.exec(href);
    if (!url || !hosts.has(url[1].toLowerCase().replace(/^www\./, ''))) return match;
    const welcome = WELCOME_PATH_RE.exec(url[2]);
    if (welcome) {
      const [, step, anchor = ''] = welcome;
      return `${before}${welcomeEmailUrl(Number(step), subscriberId, newsletterNumber)}${anchor}${quote}`;
    }
    const path = NEWSLETTER_PATH_RE.exec(url[2]);
    if (!path) return match;

    const [, slug, anchor = ''] = path;
    const resolved = slug
      ? issueUrl(slug, subscriberId, newsletterNumber)
      : libraryUrl(subscriberId, newsletterNumber, 'email');
    return `${before}${resolved}${anchor}${quote}`;
  });
}

/**
 * A page's query parameters as a query string (`?a=1&b=2`, or `''` when there
 * are none), for a redirect that must not drop them: an email link to a
 * renamed issue keeps its subscriber id and UTMs.
 */
export function carryQuery(searchParams: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) params.append(key, item);
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}
