import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import ResubscribePrompt from '@/components/resubscribe-prompt';
import RememberSubscriber from '@/components/remember-subscriber';
import { getNewsletterPublication } from '@/lib/db';
import { weekdayName } from '@/lib/newsletter/cadence';
import { getWelcomeSubject } from '@/lib/email/subjects';
import {
  getWelcomeWebEntries,
  parseWelcomeStep,
  renderWelcomeWebHtml,
  resolveWelcomeReader,
} from '@/lib/email/welcome-web';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';
import { guideBuyPath } from '@/lib/offers';
import WelcomeBody from './WelcomeBody';
import WelcomeTracker from './WelcomeTracker';
import WelcomeLockedCta from './WelcomeLockedCta';
// The same reader shell as an issue page
import styles from '../../[slug]/page.module.css';

interface Props {
  params: Promise<{ step: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const step = parseWelcomeStep((await params).step);
  if (!step) return {};
  return {
    title: `${getWelcomeSubject(step)} — Live Correctly`,
    // Personal to each reader: nothing here for search engines
    robots: { index: false },
  };
}

export default async function WelcomeEmailPage({ params, searchParams }: Props) {
  const step = parseWelcomeStep((await params).step);
  if (!step) notFound();

  // An email link's ?s= wins; otherwise fall back to the id remembered in the cookie.
  const { s } = await searchParams;
  const subscriberParam = isSubscriberId(s) ? s : null;
  const reader = await resolveWelcomeReader(subscriberParam ?? (await getRememberedSubscriberId()));
  const personal = reader.kind === 'personal' ? reader : null;

  let sendDay: string | null = null;
  if (personal?.unsubscribed) {
    const publication = await getNewsletterPublication(1);
    sendDay = publication?.sendWeekday != null ? weekdayName(publication.sendWeekday) : null;
  }

  // Rendered like an email (see renderWelcomeWebHtml) so inline spacing survives
  const bodyHtml = personal ? await renderWelcomeWebHtml(step, personal) : null;
  const entry = getWelcomeWebEntries()[step - 1];
  const name = personal
    ? [personal.subscriber.first_name, personal.subscriber.last_name].filter(Boolean).join(' ')
    : null;

  return (
    <>
      <SiteNav
        variant="back"
        backHref={subscriberParam && personal ? `/newsletter?s=${subscriberParam}` : '/newsletter'}
        hideNewsletterLink
      />
      <main className={styles.page}>
        <article>
          <WelcomeTracker step={step} personalized={!!personal} />
          <h1 className={styles.h1}>{entry.title}</h1>
          {personal ? (
            <>
              <p className={styles.builtFor}>Built for {name}</p>
              <WelcomeBody
                className={styles.body}
                html={bodyHtml ?? ''}
                // Welcome 3 offers the guide (renderWelcomeWebHtml passes the same link)
                guideHref={step === 3 ? guideBuyPath(personal.subscriber.id) : undefined}
              />
            </>
          ) : (
            <>
              <p>{entry.description}</p>
              <WelcomeLockedCta />
            </>
          )}
        </article>
        {personal?.unsubscribed && (
          <ResubscribePrompt
            subscriberId={personal.subscriber.id}
            sendDay={sendDay}
            location={`welcome_${step}`}
          />
        )}
      </main>
      <SiteFooter />
      {subscriberParam && personal && <RememberSubscriber id={subscriberParam} />}
    </>
  );
}
