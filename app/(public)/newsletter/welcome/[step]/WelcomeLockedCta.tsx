'use client';

import Link from 'next/link';
import { track } from '@/lib/analytics';
import ChartLinkRequest from '@/components/chart-link-request';
import libraryStyles from '../../page.module.css';

const LOCATION = 'welcome_locked';

/**
 * For a visitor who hasn't seen their design yet. Wording is a proposal
 * awaiting Shawn's approval. Visitors see their design; they don't "get a chart".
 */
export default function WelcomeLockedCta() {
  return (
    <aside className={libraryStyles.callout}>
      <p>
        <Link href="/design" onClick={() => track('cta_click', { location: LOCATION })}>
          See your design
        </Link>{' '}
        to read yours.
      </p>
      {/* div, not p: ChartLinkRequest opens a <form>, which can't sit inside a <p> */}
      <div>
        <ChartLinkRequest location={LOCATION} prompt="Already seen yours?" />
      </div>
    </aside>
  );
}
