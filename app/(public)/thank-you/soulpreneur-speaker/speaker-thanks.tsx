'use client';

import Image from 'next/image';
import localFont from 'next/font/local';
import { track } from '@/lib/analytics';
import Link from 'next/link';
import { SOULPRENEUR_SPEAKER_PAGE } from '@/lib/linked-page';
import { GUEST_HOST_PROMO_CODE, findOffer, guestHostBuyUrl } from '@/lib/offers';
import styles from './page.module.css';

/** The tall condensed headline face of the Austin Soulpreneurs banner (self-hosted, like the site's fonts in app/layout.tsx). */
const leagueGothic = localFont({ src: '../../../../assets/fonts/LeagueGothic-latin.woff2' });

/**
 * Thank-you for an Austin Soulpreneurs guest host: a Guided (Level 1) session
 * is free, through Guided's normal Stripe checkout with the guest-host code
 * filled in; Stripe then sends them to Guided's thank-you page to pick a time.
 * Only someone signed up (`signedUp`: their emailed link or a remembered
 * browser) gets the checkout button. Anyone else goes to /sign-up, which
 * brings them back here, or, already signed up, to /magic-link, which emails
 * this page's link. `buyerId` attributes the checkout.
 * Styled after the event's banner rather than the site.
 *
 * NEW COPY: the wording here is a draft for Shawn to approve.
 */
export default function SpeakerThanks({ signedUp, buyerId }: { signedUp: boolean; buyerId: string | null }) {
  const guided = findOffer('guided');
  const buyUrl = guestHostBuyUrl(buyerId);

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
        {signedUp ? (
          <>
            <ol className={styles.steps}>
              <li>Open checkout below. Your code is already applied, so the total is $0.</li>
              <li>Right after, pick a time for our conversation.</li>
              <li>Your personalized guide arrives by email within 24 hours.</li>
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
          </>
        ) : (
          <>
            <p className={styles.text}>
              To claim it, sign up with your birth details, so I can prepare your
              guide. Then you&rsquo;ll come straight back here to book.
            </p>
            <Link className={styles.cta} href={`/sign-up?for=${SOULPRENEUR_SPEAKER_PAGE}`}>
              Sign up to claim it
            </Link>
            <p className={styles.note}>
              Already signed up?{' '}
              <Link href={`/magic-link?for=${SOULPRENEUR_SPEAKER_PAGE}`}>Email me my link</Link>
            </p>
          </>
        )}
        <p className={styles.signoff}>With gratitude, Shawn</p>
      </div>
    </main>
  );
}
