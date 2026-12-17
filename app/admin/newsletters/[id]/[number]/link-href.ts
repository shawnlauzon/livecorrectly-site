import { LIBRARY_URL_VAR } from '@/lib/newsletter/library-block';
import { SHARE_URL_VAR } from '@/lib/newsletter/share';
import { LOCAL_URL_VAR } from '@/lib/newsletter/local-link';
import { YEAR_AHEAD_URL_VAR } from '@/lib/newsletter/year-ahead-link';

/** Link variables accepted as a whole address; each is resolved at send time. */
const LINK_VARS = [LIBRARY_URL_VAR, SHARE_URL_VAR, LOCAL_URL_VAR, YEAR_AHEAD_URL_VAR];
const LINK_VAR_HREF_RE = new RegExp(`^\\{\\{\\s*(${LINK_VARS.join('|')})\\s*\\}\\}$`);

/**
 * Validate and normalize a link address typed into the editor's link selector.
 * Returns null to reject it — the selector then removes the link.
 *
 * `{{library_url}}`, `{{share_url}}`, `{{local_url}}` and `{{year_ahead_url}}` are accepted
 * as-is; they're resolved at send time (replaceLibraryUrl(), replaceShareUrl(),
 * replaceLocalUrl(), replaceYearAheadUrl()).
 */
export function validateLinkHref(value: string, isRelative: boolean): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  // When "relative" is checked, accept any path
  if (isRelative) {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  const linkVar = LINK_VAR_HREF_RE.exec(trimmed);
  if (linkVar) return `{{${linkVar[1]}}}`;
  // Standard absolute URL handling
  if (trimmed === '#') return '#';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^[a-z0-9]([a-z0-9-]*\.)+[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

/**
 * Validate a Button block's link address: the same addresses as a text link
 * (a web address, or a link variable such as `{{year_ahead_url}}`). The
 * editor's own button check accepts only plain web addresses.
 */
export function validateButtonHref(value: string): string | null {
  return validateLinkHref(value, false);
}
