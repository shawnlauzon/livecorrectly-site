import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import RememberSubscriber from '@/components/remember-subscriber';
import { getSubscriberById } from '@/lib/db';
import { isAdminBrowser } from '@/lib/admin-marker-server';
import { resolveLeadMagnetReader } from '@/lib/newsletter/lead-magnet-reader';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';
import SpeakerThanks from './speaker-thanks';

export const metadata: Metadata = {
  title: 'Thank you, guest host — Austin Soulpreneurs × Live Correctly',
  // Only for the guest hosts Shawn sends here
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * The guest hosts' gift opens only for someone signed up, like a lead magnet:
 * their emailed link (`?s=`) or a browser that remembers them shows the
 * checkout button; anyone else signs up or asks for their link, and is emailed
 * this page's link (EMAILED_PAGES in lib/linked-page.ts).
 */
export default async function SoulpreneurSpeakerPage({ searchParams }: Props) {
  const { s } = await searchParams;
  const linkId = isSubscriberId(s) ? s : null;
  const reader = await resolveLeadMagnetReader(
    { linkId, rememberedId: await getRememberedSubscriberId() },
    getSubscriberById,
  );
  // In the admin browser (following a reader's link), checkout isn't attributed to the reader
  const buyerId = reader && !(await isAdminBrowser()) ? reader.subscriber.id : null;

  return (
    <>
      {reader?.fromLink && <RememberSubscriber id={reader.subscriber.id} />}
      <SiteNav subscriberId={reader?.subscriber.id} />
      <SpeakerThanks signedUp={reader !== null} buyerId={buyerId} />
      <SiteFooter />
    </>
  );
}
