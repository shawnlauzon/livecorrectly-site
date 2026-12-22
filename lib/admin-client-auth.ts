/**
 * Client-side storage for the admin password, sent as `Authorization: Bearer`
 * on admin API calls.
 *
 * localStorage (not sessionStorage) so one sign-in covers every tab and survives
 * a browser restart. Cleared on any 401 so a changed password prompts again.
 * Signing in also sets the admin flag (lib/admin-marker.ts) and the admin
 * session cookie (lib/admin-session.ts); signing out removes both.
 */
import { markAdminBrowser, unmarkAdminBrowser } from '@/lib/admin-marker';

export const ADMIN_PASSWORD_STORAGE_KEY = 'adminPassword';
const KEY = ADMIN_PASSWORD_STORAGE_KEY;

/** Whether this page load has asked for the admin session cookie yet. */
let sessionRequested = false;

/**
 * Ask the server for the admin session cookie (httpOnly, so this script can't
 * tell whether it's set): once per page load, and again on sign-in.
 */
function requestAdminSession(password: string): void {
  sessionRequested = true;
  fetch('/api/admin/session', { method: 'POST', headers: { Authorization: `Bearer ${password}` } })
    .then((res) => {
      // A wrong stored password: admin API calls will clear it and ask again
      if (!res.ok) console.warn(`Admin session not set: ${res.status}`);
    })
    .catch((error) => console.error('Admin session request failed:', error));
}

export function getAdminPassword(): string | null {
  if (typeof window === 'undefined') return null;
  const password = localStorage.getItem(KEY);
  // Browsers signed in before the admin flag or session existed get them on
  // their next admin page load (every admin page reads the password)
  if (password) {
    markAdminBrowser();
    if (!sessionRequested) requestAdminSession(password);
  }
  return password;
}

export function setAdminPassword(password: string): void {
  localStorage.setItem(KEY, password);
  markAdminBrowser();
  requestAdminSession(password);
}

export function clearAdminPassword(): void {
  localStorage.removeItem(KEY);
  unmarkAdminBrowser();
  sessionRequested = false;
  fetch('/api/admin/session', { method: 'DELETE', keepalive: true })
    .catch((error) => console.error('Admin session sign-out failed:', error));
}
