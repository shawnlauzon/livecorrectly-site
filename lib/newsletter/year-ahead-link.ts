import { subscriberPageUrl } from './local-link';

/** The Your year ahead offer page. */
export const YEAR_AHEAD_PAGE_PATH = '/year-ahead';

/**
 * Template variable for a reader's link to the Your year ahead offer, used as
 * a link's address in the editor. resolve.ts lists it in TEMPLATE_VARS so
 * Liquid and the broadcast converter leave it alone.
 */
export const YEAR_AHEAD_URL_VAR = 'year_ahead_url';

const YEAR_AHEAD_URL_RE = new RegExp(`\\{\\{\\s*${YEAR_AHEAD_URL_VAR}\\s*\\}\\}`, 'g');

/**
 * Replace each `{{year_ahead_url}}` with the reader's offer page address: in
 * email it carries their id, so the page knows who clicked and can prefill
 * their email at checkout (see subscriberPageUrl()).
 */
export function replaceYearAheadUrl(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: 'web' | 'email',
): string {
  const url = subscriberPageUrl(YEAR_AHEAD_PAGE_PATH, subscriberId, newsletterNumber, mode);
  return html.replace(YEAR_AHEAD_URL_RE, () => url);
}
