import Image from 'next/image';
import Link from 'next/link';
import ChartForm from '@/components/chart-form';
import SectionTracker from '@/components/section-tracker';
import SiteFooter from '@/components/site-footer';
import Wrap from '@/components/wrap';
import BackToForm from './back-to-form';
import {
  BIO,
  FAQS,
  SECTION_HEADINGS,
  howItWorks,
  type LandingContent,
} from '@/lib/landing/content';
import styles from './landing-page.module.css';

/**
 * A landing page for the free design signup. Every page has the same
 * sections; `content` carries the words that differ (lib/landing/content.ts).
 */
export default function LandingPage({
  content,
  sendDay,
}: {
  content: LandingContent;
  sendDay: string | null;
}) {
  const { page, heading, opening, outcomes, quote } = content;

  return (
    <>
      <Wrap as="header" className={styles.header}>
        <Link href="/" className={styles.wordmark}>
          Live <em>Correctly</em>
        </Link>
      </Wrap>

      <main>
        <Wrap className={styles.opening}>
          <div>
            <h1 className={styles.h1}>{heading}</h1>
            <p className={styles.lead}>{opening}</p>
          </div>
          <div>
            <ChartForm page={page} id="signup" />
          </div>
        </Wrap>

        <SectionTracker name="landing_outcomes">
          <section className={styles.section}>
            <Wrap>
              <h2 className={styles.h2}>{SECTION_HEADINGS.outcomes}</h2>
              <ul className={styles.outcomes}>
                {outcomes.map((o) => (
                  <li key={o} className={styles.outcome}>{o}</li>
                ))}
              </ul>
            </Wrap>
          </section>
        </SectionTracker>

        <SectionTracker name="landing_how">
          <section className={styles.section}>
            <Wrap>
              <h2 className={styles.h2}>{SECTION_HEADINGS.how}</h2>
              <p className={styles.prose}>{howItWorks(sendDay)}</p>
            </Wrap>
          </section>
        </SectionTracker>

        <SectionTracker name="landing_about">
          <section className={styles.section}>
            <Wrap className={styles.about}>
              <div className={styles.portrait}>
                <Image
                  className={styles.portraitImg}
                  src="/shawn-lauzon-headshot.jpg"
                  alt="Shawn Lauzon"
                  fill
                  sizes="12rem"
                />
              </div>
              <div>
                <h2 className={styles.h2}>{SECTION_HEADINGS.about}</h2>
                <p className={styles.prose}>{BIO}</p>
              </div>
            </Wrap>
          </section>
        </SectionTracker>

        <SectionTracker name="landing_quote">
          <section className={styles.section}>
            <Wrap>
              <blockquote className={styles.quote}>
                <p className={styles.quoteText}>&ldquo;{quote.text}&rdquo;</p>
                <cite className={styles.cite}>
                  &mdash; {quote.name}, {quote.role}
                </cite>
              </blockquote>
            </Wrap>
          </section>
        </SectionTracker>

        <SectionTracker name="landing_faq">
          <section className={styles.section}>
            <Wrap>
              <h2 className={styles.h2}>{SECTION_HEADINGS.faq}</h2>
              <dl className={styles.faq}>
                {FAQS.map(({ q, a }) => (
                  <div key={q} className={styles.faqItem}>
                    <dt className={styles.faqQ}>{q}</dt>
                    <dd className={styles.faqA}>{a}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.back}>
                <BackToForm page={page} />
              </p>
            </Wrap>
          </section>
        </SectionTracker>
      </main>

      <SiteFooter />
    </>
  );
}
