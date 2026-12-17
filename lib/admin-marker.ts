/**
 * The admin flag: a cookie that says "this browser is Shawn's admin browser".
 * Set when signing in to /admin, removed on sign-out (lib/admin-client-auth.ts).
 *
 * The admin previews issues as particular readers, so following a link from
 * the preview opens that reader's personalized page. With the flag, those
 * pages still show the reader's content, but nothing changes for the reader:
 * nothing is saved, sent, filled in at checkout, attributed to them, or
 * remembered in this browser.
 *
 * It is not a credential: it can only stop things happening, so anyone who
 * sets it on themselves only affects their own clicks.
 */
export const ADMIN_MARKER_COOKIE = 'lc_admin';

import { forgetCookieString } from '@/lib/subscriber-cookie';

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Copy for an action skipped because of the flag. NEW COPY: Shawn to rewrite. */
export const ADMIN_PREVIEW_COPY = {
  notSaved: 'Admin preview: nothing was saved.',
  notUnsubscribed: 'Admin preview: this reader is still subscribed.',
} as const;

/** True in a browser with the flag set. */
export function isAdminMarked(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split('; ').some((c) => c === `${ADMIN_MARKER_COOKIE}=1`);
}

/** Sets the flag, and forgets any reader this browser remembered from a link followed earlier. */
export function markAdminBrowser(): void {
  if (isAdminMarked()) return;
  document.cookie = forgetCookieString();
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ADMIN_MARKER_COOKIE}=1; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
}

export function unmarkAdminBrowser(): void {
  document.cookie = `${ADMIN_MARKER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/** True when a request comes from the admin browser. */
export function isAdminRequest(request: { cookies: { get(name: string): { value: string } | undefined } }): boolean {
  return request.cookies.get(ADMIN_MARKER_COOKIE)?.value === '1';
}
