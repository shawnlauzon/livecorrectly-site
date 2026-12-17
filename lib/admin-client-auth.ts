/**
 * Client-side storage for the admin password, sent as `Authorization: Bearer`
 * on admin API calls.
 *
 * localStorage (not sessionStorage) so one sign-in covers every tab and survives
 * a browser restart. Cleared on any 401 so a changed password prompts again.
 * Signing in also sets the admin flag (lib/admin-marker.ts); signing out
 * removes it.
 */
import { markAdminBrowser, unmarkAdminBrowser } from '@/lib/admin-marker';

export const ADMIN_PASSWORD_STORAGE_KEY = 'adminPassword';
const KEY = ADMIN_PASSWORD_STORAGE_KEY;

export function getAdminPassword(): string | null {
  if (typeof window === 'undefined') return null;
  const password = localStorage.getItem(KEY);
  // Browsers signed in before the admin flag existed get it on their next
  // admin page load (every admin page reads the password)
  if (password) markAdminBrowser();
  return password;
}

export function setAdminPassword(password: string): void {
  localStorage.setItem(KEY, password);
  markAdminBrowser();
}

export function clearAdminPassword(): void {
  localStorage.removeItem(KEY);
  unmarkAdminBrowser();
}
