import { PRODUCTION_URL } from '@/lib/site-url';
import { libraryUrl } from './library-block';
import { bareHost } from './image-link';
import { subscriberPageUrl } from './local-link';
import { LEAD_MAGNET_SLUG_FORMAT, RESERVED_SLUGS } from './lead-magnet-slug';

/**
 * Links from one newsletter issue to another.
 *
 * The author writes an ordinary link to an issue's web page. In email it's
 * upgraded to carry the subscriber id (so the linked issue is personalized)
 * and the email UTMs (so GA4 attributes the visit to the issue that sent it).
 */

/** The plain public address of a lead magnet: what the author links to. */
export function leadMagnetWebUrl(slug: string): string {
  return `${PRODUCTION_URL}/${slug}`;
}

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
  const base = `${process.env.APP_URL ?? PRODUCTION_URL}/newsletter/${slug}`;
  const utm = `utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`;
  return subscriberId ? `${base}?s=${subscriberId}&${utm}` : `${base}?${utm}`;
}


/** The site's own hosts (production, plus APP_URL when it differs), without `www.`. */
export function ownHosts(): Set<string> {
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
/** One top-level path segment, with an optional anchor and no query string. */
const TOP_LEVEL_PATH_RE = /^\/([^/?#]+)\/?(#.*)?$/;

/**
 * A lead magnet's slug when `path` is its address: a top-level path in a
 * slug's shape that no page of the site claims (every top-level route is in
 * RESERVED_SLUGS), so a lead magnet's, or one it was renamed from (that
 * redirects, keeping the query).
 */
function leadMagnetPath(path: string): { slug: string; anchor: string } | null {
  const match = TOP_LEVEL_PATH_RE.exec(path);
  if (!match || !LEAD_MAGNET_SLUG_FORMAT.test(match[1]) || RESERVED_SLUGS.has(match[1])) return null;
  return { slug: match[1], anchor: match[2] ?? '' };
}

/**
 * Upgrade every link to the newsletter index, to an issue's web page
 * (`/newsletter/<slug>`) or to a lead magnet (`/<slug>`) on the site's own
 * host to the address email links carry: see issueUrl(), libraryUrl() and
 * subscriberPageUrl() (a lead magnet then opens as the reader's own).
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
    const path = NEWSLETTER_PATH_RE.exec(url[2]);
    if (!path) {
      const leadMagnet = leadMagnetPath(url[2]);
      if (!leadMagnet) return match;
      const resolved = subscriberPageUrl(`/${leadMagnet.slug}`, subscriberId, newsletterNumber, 'email');
      return `${before}${resolved}${leadMagnet.anchor}${quote}`;
    }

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
