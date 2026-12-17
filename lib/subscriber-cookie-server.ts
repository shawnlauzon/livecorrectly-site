import { cookies } from 'next/headers';
import { GUIDE_BUYER_COOKIE, SUBSCRIBER_COOKIE, isSubscriberId } from './subscriber-cookie';
import { isAdminRequest } from './admin-marker';

/**
 * Subscriber id remembered in the visitor's cookie, or null when absent or
 * malformed, and always null in the admin browser (which never stands in for a
 * reader; see lib/admin-marker.ts). Reading cookies() makes the calling route dynamic.
 */
export async function getRememberedSubscriberId(): Promise<string | null> {
  const store = await cookies();
  if (isAdminRequest({ cookies: store })) return null;
  const value = store.get(SUBSCRIBER_COOKIE)?.value;
  return isSubscriberId(value) ? value : null;
}

/**
 * Subscriber id noted by /guide/buy on the way to Stripe, or null. Only sent to
 * /guide paths, so read it from /guide/thanks.
 */
export async function getGuideBuyerId(): Promise<string | null> {
  const value = (await cookies()).get(GUIDE_BUYER_COOKIE)?.value;
  return isSubscriberId(value) ? value : null;
}
