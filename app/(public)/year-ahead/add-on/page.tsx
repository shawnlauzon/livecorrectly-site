import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import RememberSubscriber from '@/components/remember-subscriber';
import { findOffer } from '@/lib/offers';
import { YEAR_AHEAD_OFFER_ID, getYearAheadPrices } from '@/lib/year-ahead';
import FunnelStep from '../funnel-step';
import AddOnChoice from '../AddOnChoice';
import { funnelSubscriber } from '../subscriber';
import { YEAR_AHEAD_COPY, fill } from '../copy';
import styles from '../page.module.css';

export const metadata: Metadata = {
  title: 'Add a Guided session — Live Correctly',
  robots: { index: false, follow: false },
};

/**
 * Step 2 of the Your year ahead funnel: offer the Guided session as an add-on,
 * then on to Stripe Checkout either way.
 */
export default async function YearAheadAddOnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const reader = await funnelSubscriber(params.s);
  const prices = await getYearAheadPrices();
  const guided = findOffer('guided');
  const yearAhead = findOffer(YEAR_AHEAD_OFFER_ID);
  if (!guided || !yearAhead) throw new Error('The guided and year-ahead offers must exist in lib/offers.ts');
  const copy = YEAR_AHEAD_COPY.addOn;

  return (
    <>
      <FunnelStep step="add_on" />
      {reader.fromLink && reader.id && <RememberSubscriber id={reader.id} />}
      <SiteNav subscriberId={reader.id ?? undefined} />
      <main className={styles.page}>
        <h1 className={styles.h1}>{copy.heading}</h1>
        <p className={styles.lede}>{copy.why}</p>
        <h2 className={styles.h2}>{guided.name}</h2>
        <p className={styles.description}>{guided.description}</p>
        <p className={styles.price}>{fill(copy.priceLine, { price: prices.guided, regular: guided.price })}</p>
        {params.error === 'checkout' && (
          <p className={styles.error} role="alert">
            {copy.error}
          </p>
        )}
        <AddOnChoice
          subscriberId={reader.id}
          yearAhead={{ name: yearAhead.name, price: prices.yearAhead }}
          guided={{ name: guided.name, price: prices.guided }}
        />
      </main>
      <SiteFooter />
    </>
  );
}
