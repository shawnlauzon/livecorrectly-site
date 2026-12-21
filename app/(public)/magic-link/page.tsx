import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import ChartLinkRequest from '@/components/chart-link-request';
import { MAGIC_LINK_COPY } from './copy';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Get back to your design — Live Correctly',
  // A utility page, reached from "Already signed up?" links
  robots: { index: false, follow: false },
};

/**
 * The site has no sign-in: someone already signed up, on a new browser, has
 * a link to their design emailed (the same request as "Already signed up?"
 * elsewhere). The front page's "Already signed up?" links here.
 */
export default function MagicLinkPage() {
  return (
    <>
      <SiteNav variant="logo" />
      <main className={styles.page}>
        <h1 className={styles.h1}>{MAGIC_LINK_COPY.heading}</h1>
        <p className={styles.intro}>{MAGIC_LINK_COPY.intro}</p>
        <ChartLinkRequest location="magic_link" alwaysOpen />
      </main>
      <SiteFooter />
    </>
  );
}
