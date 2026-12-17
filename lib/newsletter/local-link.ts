import { PRODUCTION_URL } from '@/lib/site-url';

/** The "Are you in Austin?" page, where a reader says whether they're local. */
export const LOCAL_PAGE_PATH = '/austin';

/**
 * Template variable for a reader's link to the Austin page, used as a link's
 * address in the editor. resolve.ts lists it in TEMPLATE_VARS so Liquid and
 * the broadcast converter leave it alone.
 */
export const LOCAL_URL_VAR = 'local_url';

const LOCAL_URL_RE = new RegExp(`\\{\\{\\s*${LOCAL_URL_VAR}\\s*\\}\\}`, 'g');

/**
 * The Austin page's address. In email it carries the subscriber id (the page
 * needs to know who's answering) and the email UTMs. On the web the reader is
 * already on the site, so it's the plain page, which reads the remembered id.
 * `subscriberId` may be a Resend placeholder like `{{{contact.neon_id}}}`.
 */
export function localUrl(subscriberId: string | undefined, newsletterNumber: number, mode: 'web' | 'email'): string {
  return subscriberPageUrl(LOCAL_PAGE_PATH, subscriberId, newsletterNumber, mode);
}

/**
 * A site page's address in a newsletter. In email it carries the subscriber id
 * (?s=, so the page knows the reader) and the email UTMs; on the web it's the
 * plain page, which reads the remembered id.
 */
export function subscriberPageUrl(
  path: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: 'web' | 'email',
): string {
  const base = `${process.env.APP_URL ?? PRODUCTION_URL}${path}`;
  if (mode === 'web') return base;
  const utm = `utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`;
  return subscriberId ? `${base}?s=${subscriberId}&${utm}` : `${base}?${utm}`;
}

/** Replace each `{{local_url}}` with the reader's Austin page address (see localUrl()). */
export function replaceLocalUrl(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: 'web' | 'email',
): string {
  const url = localUrl(subscriberId, newsletterNumber, mode);
  return html.replace(LOCAL_URL_RE, () => url);
}
