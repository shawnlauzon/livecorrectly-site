'use client';

import Link from 'next/link';
import { track } from '@/lib/analytics';
import { FREE_CALL_URL } from '@/lib/offers';

/**
 * Main button + small line under it, shared by the hero and closing CTA.
 * New visitors: get their design (free), or, already signed up, a link to
 * /magic-link to have the link to it emailed.
 * Known subscribers: work with me, or a free 15-minute conversation first.
 */
export default function CtaPair({
  subscriber = false,
  location,
  subClassName,
}: {
  subscriber?: boolean;
  location: string;
  subClassName?: string;
}) {
  if (subscriber) {
    return (
      <>
        <Link
          className="btn"
          href="/work-with-me"
          onClick={() => track('work_with_me_click', { location })}
        >
          Work with me
        </Link>
        <p className={subClassName}>
          Or{' '}
          <a
            className="link"
            href={FREE_CALL_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('book_consultation_click', { location })}
          >
            book a free 15-minute conversation
          </a>{' '}
          to see how I can help
        </p>
      </>
    );
  }

  return (
    <>
      <Link
        className="btn"
        href="/design"
        onClick={() => track('cta_click', { location })}
      >
        See how you&rsquo;re designed (free)
      </Link>
      {/* No sign-in on the site: someone already signed up, on a new browser,
          has a link to their design emailed from /magic-link */}
      <p className={subClassName}>
        Already signed up?{' '}
        <Link className="link" href="/magic-link">
          Email me my link
        </Link>
      </p>
    </>
  );
}
