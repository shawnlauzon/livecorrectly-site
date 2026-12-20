import * as React from 'react';
import { getSubscriberByEmailIgnoreCase, claimRepeatableEmailSend, releaseRepeatableEmailSend, setEmailSendResendId, getLeadMagnetBySlug } from '@/lib/db';
import type { EmailStatus } from '@/lib/types/subscriber';
import { sendTransactionalEmail, formatEmailRecipient } from '@/lib/email/send';
import { PRODUCTION_URL } from '@/lib/site-url';
import { LEAD_MAGNET_SLUG_FORMAT } from '@/lib/newsletter/lead-magnet-slug';
import { ChartLink, subjectFor } from '@/emails/chart-link';

/** email_type / Resend label for the "email me my link" message. */
export const CHART_LINK_EMAIL_TYPE = 'chart_link';

/** At most one link per subscriber in this window, so the form can't be used to flood an inbox. */
const MIN_INTERVAL_MINUTES = 10;

/**
 * Who can request their link. Unsubscribed people can — they asked for this one
 * email, and it is transactional. Bounced/complained/suppressed addresses can't:
 * mail won't arrive, or sending again would hurt sender reputation.
 */
const ELIGIBLE_STATUSES: readonly EmailStatus[] = ['active', 'failed', 'unsubscribed'];

/** Shape of a newsletter issue's slug (/newsletter/<slug>). */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ChartLinkResult = 'sent' | 'not_found' | 'rate_limited' | 'failed';

/**
 * Email a returning subscriber their personalized links: the newsletter (back to
 * `slug` when they were reading an issue) and their chart. Callers must not reveal
 * the result to the visitor — it would tell them whether an email is subscribed.
 */
export async function requestChartLink({
  email,
  slug,
  leadMagnetSlug,
}: {
  email: string;
  slug?: string;
  /** A lead magnet to link first; an unknown or malformed slug is ignored. */
  leadMagnetSlug?: string;
}): Promise<ChartLinkResult> {
  const subscriber = await getSubscriberByEmailIgnoreCase(email.trim());
  if (!subscriber || !ELIGIBLE_STATUSES.includes(subscriber.email_status)) return 'not_found';

  const leadMagnetRow =
    leadMagnetSlug && LEAD_MAGNET_SLUG_FORMAT.test(leadMagnetSlug) ? await getLeadMagnetBySlug(leadMagnetSlug) : null;

  const claimed = await claimRepeatableEmailSend({
    subscriberId: subscriber.id,
    emailType: CHART_LINK_EMAIL_TYPE,
    category: 'transactional',
    minIntervalMinutes: MIN_INTERVAL_MINUTES,
  });
  if (!claimed) return 'rate_limited';

  const appUrl = process.env.APP_URL ?? PRODUCTION_URL;
  const utm = `utm_source=livecorrectly&utm_medium=email&utm_campaign=${CHART_LINK_EMAIL_TYPE}`;
  const newsletterPath = slug && SLUG_RE.test(slug) ? `/newsletter/${slug}` : '/newsletter';

  const leadMagnet = leadMagnetRow?.slug
    ? {
        title: leadMagnetRow.subject,
        url: `${appUrl}/${leadMagnetRow.slug}?s=${subscriber.id}&${utm}`,
      }
    : undefined;

  // A failed send releases the claim, so trying again works at once rather
  // than answering rate_limited for the rest of the interval.
  const release = () =>
    releaseRepeatableEmailSend({
      subscriberId: subscriber.id,
      emailType: CHART_LINK_EMAIL_TYPE,
      minIntervalMinutes: MIN_INTERVAL_MINUTES,
    });

  let result: Awaited<ReturnType<typeof sendTransactionalEmail>>;
  try {
    result = await sendTransactionalEmail({
      to: formatEmailRecipient(subscriber.first_name, subscriber.last_name, subscriber.email),
      subject: subjectFor(leadMagnet),
      react: React.createElement(ChartLink, {
        firstName: subscriber.first_name,
        newsletterUrl: `${appUrl}${newsletterPath}?s=${subscriber.id}&${utm}`,
        chartUrl: `${appUrl}/see-your-design/${subscriber.id}?${utm}`,
        leadMagnet,
      }),
      emailLabel: CHART_LINK_EMAIL_TYPE,
    });
  } catch (err) {
    await release();
    throw err;
  }
  if (!result.success || !result.id) {
    await release();
    return 'failed';
  }

  await setEmailSendResendId(subscriber.id, CHART_LINK_EMAIL_TYPE, result.id);
  return 'sent';
}
