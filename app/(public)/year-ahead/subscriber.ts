import { getSubscriberById } from '@/lib/db';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';

/**
 * The reader on a funnel page: an email link's ?s= wins (checked against the
 * database), then the remembered-subscriber cookie. `fromLink` says the id
 * came from the link, so the page remembers it.
 */
export async function funnelSubscriber(s: unknown): Promise<{ id: string | null; fromLink: boolean }> {
  const fromParam = isSubscriberId(s) ? await getSubscriberById(s) : null;
  if (fromParam) return { id: fromParam.id, fromLink: true };
  const remembered = await getRememberedSubscriberId();
  const subscriber = remembered ? await getSubscriberById(remembered) : null;
  return { id: subscriber?.id ?? null, fromLink: false };
}
