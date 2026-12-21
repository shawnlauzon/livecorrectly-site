import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import ChartForm from '@/components/chart-form';
import { emailedPage } from '@/lib/linked-page';
import { SIGN_UP_COPY } from './copy';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Sign up — Live Correctly',
  // A utility page, reached from pages that need someone signed up
  robots: { index: false, follow: false },
};

/**
 * Just the sign-up form, for pages whose offer needs someone signed up (the
 * guest hosts' thank-you): `?for=<key>` (an EMAILED_PAGES page) sends a new
 * sign-up back there; an email already on file is emailed that page's link.
 * Without it, a sign-up goes to their design as usual.
 */
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const returnTo = emailedPage((await searchParams).for);
  return (
    <>
      <SiteNav variant="logo" />
      <main className={styles.page}>
        <h1 className={styles.h1}>{SIGN_UP_COPY.heading}</h1>
        <p className={styles.intro}>
          {returnTo ? SIGN_UP_COPY.introFor(returnTo.title) : SIGN_UP_COPY.intro}
        </p>
        <ChartForm {...(returnTo && { returnTo: { slug: returnTo.slug, path: returnTo.path } })} />
      </main>
      <SiteFooter />
    </>
  );
}
