'use client';

import Image from 'next/image';
import { League_Gothic } from 'next/font/google';
import { track } from '@/lib/analytics';
import { GUEST_HOST_PROMO_CODE, findOffer, guestHostBuyUrl } from '@/lib/offers';
import styles from './page.module.css';

/** The tall condensed headline face of the Austin Soulpreneurs banner. */
const leagueGothic = League_Gothic({ subsets: ['latin'] });

/**
 * Thank-you for an Austin Soulpreneurs guest host: a Guided session is free,
 * through Guided's normal Stripe checkout with the guest-host code filled in;
 * Stripe then sends them to Guided's thank-you page to pick a time.
 * Styled after the event's banner rather than the site.
 *
 * NEW COPY: the wording here is a draft for Shawn to approve.
 */
export default function SpeakerThanks() {
  const guided = findOffer('guided');
  const buyUrl = guestHostBuyUrl();

  return (
    <main className={styles.page}>
      <Image
        className={styles.banner}
        src="/soulpreneurs/austin-soulpreneurs-banner.png"
        alt="Austin Soulpreneurs, hosted at STATION Austin"
        width={1200}
        height={343}
        priority
      />
      <div className={styles.body}>
        <h1 className={`${styles.h1} ${leagueGothic.className}`}>
          Thank you for being a guest host
        </h1>
        <p className={styles.lede}>
          Sitting down with you at Austin Soulpreneurs meant a lot, to me and to
          everyone in the room. As a thank-you, I&rsquo;d like to gift you a
          Living Correctly Level 1 session with me.
        </p>
        {guided && <p className={styles.text}>{guided.description}</p>}
        <ol className={styles.steps}>
          <li>Open checkout below. Your code is already applied, so the total is $0.</li>
          <li>Right after, pick a time for our conversation.</li>
          <li>
            If I don&rsquo;t have your birth details yet, I&rsquo;ll ask for them
            there, and your personalized guide arrives by email within 24 hours.
          </li>
        </ol>
        <a
          className={styles.cta}
          href={buyUrl ?? 'mailto:shawn@livecorrectly.com?subject=Level%201%20session'}
          {...(buyUrl ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          onClick={() =>
            guided &&
            track('begin_checkout', {
              currency: 'USD',
              value: 0,
              coupon: GUEST_HOST_PROMO_CODE,
              items: [{ item_id: guided.id, item_name: guided.name, price: guided.price, discount: guided.price }],
              location: 'soulpreneur_speaker',
            })
          }
        >
          Book your free session
        </a>
        <p className={styles.note}>
          If checkout doesn&rsquo;t show the discount, enter{' '}
          <strong>{GUEST_HOST_PROMO_CODE}</strong> as the promotion code.
        </p>
        <p className={styles.signoff}>With gratitude, Shawn</p>
      </div>
    </main>
  );
}
