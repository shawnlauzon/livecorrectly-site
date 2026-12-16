/**
 * Lightbox links: words in an issue linked to an image Shawn uploaded. The
 * link's address is the image itself (`<own host>/i/...`, as
 * /api/admin/upload-image returns), so in email it simply opens the image;
 * on the web issue page it opens in a lightbox.
 *
 * Client-safe: the hosts are passed in (from ownHosts() on the server),
 * because APP_URL isn't available in the browser.
 */

/** An absolute http(s) address split into host and path. */
const ABSOLUTE_URL_RE = /^https?:\/\/([^/?#]+)(\/[^?#]*)?/i;

/** True when `href` is an uploaded image on one of `hosts` (lower-case, without `www.`). */
export function isUploadedImageUrl(href: string, hosts: ReadonlySet<string>): boolean {
  const url = ABSOLUTE_URL_RE.exec(href);
  if (!url) return false;
  const host = url[1].toLowerCase().replace(/^www\./, '');
  return hosts.has(host) && (url[2] ?? '').startsWith('/i/');
}
