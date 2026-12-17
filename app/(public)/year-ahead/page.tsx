import type { Metadata } from 'next';
import Link from 'next/link';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import RememberSubscriber from '@/components/remember-subscriber';
import { findOffer } from '@/lib/offers';
import { YEAR_AHEAD_ADD_ON_PATH, YEAR_AHEAD_OFFER_ID, getYearAheadPrices } from '@/lib/year-ahead';
import FunnelStep from './funnel-step';
import { funnelSubscriber } from './subscriber';
import { YEAR_AHEAD_COPY, fill } from './copy';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Your year ahead — Live Correctly',
  // Reached from a newsletter link, at a price that isn't public
  robots: { index: false, follow: false },
};

/**
 * Your year ahead offer, step 1 of the funnel. A reader's {{year_ahead_url}}
 * newsletter link opens it with ?s=<their id>; accepting goes to the add-on page.
 * Like every buy page in the funnel, its header is the logo alone, with no links.
 */
export default async function YearAheadPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const reader = await funnelSubscriber(params.s);
  const prices = await getYearAheadPrices();
  const offer = findOffer(YEAR_AHEAD_OFFER_ID);
  if (!offer) throw new Error('The year-ahead offer must exist in lib/offers.ts');
  const copy = YEAR_AHEAD_COPY.offer;
  const next = reader.id ? `${YEAR_AHEAD_ADD_ON_PATH}?s=${reader.id}` : YEAR_AHEAD_ADD_ON_PATH;

  return (
    <>
      <FunnelStep step="offer" />
      {reader.fromLink && reader.id && <RememberSubscriber id={reader.id} />}
      <SiteNav variant="logo" />
      <main className={styles.page}>
        <h1 className={styles.h1}>{copy.heading}</h1>
        <p className={styles.lede}>{copy.lede}</p>
        <h2 className={styles.h2}>{copy.includesHeading}</h2>
        <ul className={styles.includes}>
          <li>{copy.session}</li>
          <li>{copy.starterGuide}</li>
          <li>{copy.yearGuide}</li>
        </ul>
        <p className={styles.price}>{fill(copy.priceLine, { price: prices.yearAhead, regular: offer.price })}</p>
        <div className={styles.actions}>
          <Link href={next} className={styles.book}>
            {copy.accept}
          </Link>
        </div>
        <p className={styles.note}>{copy.rescheduling}</p>
        <p className={styles.description}>{copy.reassurance}</p>
        <h2 className={styles.h2}>{copy.whyHeading}</h2>
        {copy.why.map((paragraph) => (
          <p key={paragraph} className={styles.description}>{paragraph}</p>
        ))}
        <blockquote className={styles.quote}>
          <p>&ldquo;{copy.quote.text}&rdquo;</p>
          <cite className={styles.cite}>&mdash; {copy.quote.name}</cite>
        </blockquote>
      </main>
      <SiteFooter />
    </>
  );
}
