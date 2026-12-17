import { ADMIN_PASSWORD_STORAGE_KEY } from '@/lib/admin-client-auth';
import { PRODUCTION_URL } from '@/lib/site-url';

/** The live site's host, without www (both forms count). */
const LIVE_HOST = new URL(PRODUCTION_URL).hostname.replace(/^www\./, '');

/**
 * Visits that shouldn't count in analytics (Vercel Web Analytics, GA4 page
 * views and events), so the numbers are real readers only:
 * - a browser signed in to /admin (Shawn's own visits)
 * - admin preview views (`?preview=true`)
 * - anywhere but the live site: preview deployments, local copies
 */
export function isExcludedFromAnalytics(): boolean {
  if (location.hostname.replace(/^www\./, '') !== LIVE_HOST) return true;
  if (new URLSearchParams(location.search).get('preview') === 'true') return true;
  try {
    return localStorage.getItem(ADMIN_PASSWORD_STORAGE_KEY) !== null;
  } catch {
    // Storage blocked (privacy settings): we can't tell it's the admin, so it
    // counts like any visitor. Normal for those browsers, so not logged.
    return false;
  }
}

/**
 * The same test as an inline JavaScript expression, for the GA4 script that
 * runs before the app (it decides whether to send the page view). Must agree
 * with isExcludedFromAnalytics(); tests/analytics-exclusion.test.ts checks it.
 */
export const ANALYTICS_EXCLUSION_SCRIPT =
  `(function(){` +
  `if(location.hostname.replace(/^www\\./,'')!==${JSON.stringify(LIVE_HOST)})return true;` +
  `if(new URLSearchParams(location.search).get('preview')==='true')return true;` +
  `try{return localStorage.getItem(${JSON.stringify(ADMIN_PASSWORD_STORAGE_KEY)})!==null;}catch(e){return false;}` +
  `})()`;
