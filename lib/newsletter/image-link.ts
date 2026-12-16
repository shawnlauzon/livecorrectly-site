/**
 * Lightbox links: words in an issue linked to an image Shawn uploaded. The
 * link's address is the image itself (`<own host>/i/...`, as
 * /api/admin/upload-image returns), so in email it simply opens the image;
 * on the web issue page it opens in a lightbox.
 *
 * Client-safe: the hosts are passed in (from ownHosts() on the server, or
 * browserImageHosts() in the browser), because APP_URL isn't available there.
 */

import { PRODUCTION_URL } from '@/lib/site-url';

/** An absolute http(s) address split into host and path. */
const ABSOLUTE_URL_RE = /^https?:\/\/([^/?#]+)(\/[^?#]*)?/i;

/** Host of an origin, lower-cased and without a leading `www.` (as ownHosts() gives them). */
export function bareHost(origin: string): string {
  return new URL(origin).host.toLowerCase().replace(/^www\./, '');
}

/**
 * The site's own hosts as seen from a page in the browser: production, plus
 * the page's own host (uploads are addressed from APP_URL, the deployment
 * serving the admin page).
 */
export function browserImageHosts(pageOrigin: string): string[] {
  return [...new Set([bareHost(PRODUCTION_URL), bareHost(pageOrigin)])];
}

/** True when `href` is an uploaded image on one of `hosts` (lower-case, without `www.`). */
export function isUploadedImageUrl(href: string, hosts: ReadonlySet<string>): boolean {
  const url = ABSOLUTE_URL_RE.exec(href);
  if (!url) return false;
  const host = url[1].toLowerCase().replace(/^www\./, '');
  return hosts.has(host) && (url[2] ?? '').startsWith('/i/');
}
