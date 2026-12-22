import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import RememberSubscriber from '@/components/remember-subscriber';
import { getSubscriberById } from '@/lib/db';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';
import AustinAnswer from './AustinAnswer';
import { AUSTIN_COPY } from './copy';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Are you in Austin? — Live Correctly',
  // A personal page reached from a newsletter link
  robots: { index: false, follow: false },
};

/**
 * "Are you in or near Austin?" A reader's {{local_url}} newsletter link opens
 * this page; their answer is saved only when they press a button.
 */
export default async function AustinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // An email link's ?s= wins; otherwise fall back to the id remembered in the cookie.
  const subscriberParam = isSubscriberId(params.s) ? params.s : null;
  const subscriberId = subscriberParam ?? (await getRememberedSubscriberId());
  const subscriber = subscriberId ? await getSubscriberById(subscriberId) : null;

  return (
    <>
      {/* Just the logo, like the site's other single-purpose pages */}
      <SiteNav variant="logo" />
      <main className={styles.page}>
        <h1 className={styles.h1}>{AUSTIN_COPY.heading}</h1>
        {subscriber ? (
          <>
            <p className={styles.intro}>{AUSTIN_COPY.intro}</p>
            <AustinAnswer subscriberId={subscriber.id} saved={subscriber.austin_local} />
          </>
        ) : (
          <p className={styles.intro}>{AUSTIN_COPY.noReader}</p>
        )}
      </main>
      <SiteFooter />
      {subscriberParam && subscriber && <RememberSubscriber id={subscriberParam} />}
    </>
  );
}
