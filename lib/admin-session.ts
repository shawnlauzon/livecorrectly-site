import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * The admin session: an httpOnly cookie the server can trust, set when the
 * admin signs in (POST /api/admin/session) and removed on sign-out. Unlike the
 * admin flag (lib/admin-marker.ts), which only stops things happening, this
 * one unlocks things (draft issues on /newsletter), so its value is an HMAC of
 * ADMIN_PASSWORD: it can't be made without the password, and changing the
 * password signs every browser out.
 */
export const ADMIN_SESSION_COOKIE = 'lc_admin_session';
export const ADMIN_SESSION_MAX_AGE = 365 * 24 * 60 * 60;

/** The cookie's value for the current ADMIN_PASSWORD. */
export function adminSessionToken(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('ADMIN_PASSWORD environment variable is not set');
  return createHmac('sha256', password).update('lc-admin-session-v1').digest('hex');
}

/** True when `value` is the current admin session token. */
export function isAdminSessionToken(value: string | undefined): boolean {
  if (!value) return false;
  const expected = Buffer.from(adminSessionToken());
  const given = Buffer.from(value);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** True when this request carries the admin session. Reading cookies() makes the calling route dynamic. */
export async function isAdminSession(): Promise<boolean> {
  return isAdminSessionToken((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
}
