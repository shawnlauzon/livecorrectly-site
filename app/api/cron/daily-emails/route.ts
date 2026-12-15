import { NextRequest, NextResponse } from 'next/server';
import { getWelcomeDueSubscribers, getWelcomeResendDueSubscribers, advanceEmailSeries, setWelcomeResendStep, acquireCronLock, recordEmailSend } from '@/lib/db';
import { sendWelcomeEmail, formatEmailRecipient, buildUnsubscribeUrl } from '@/lib/email/send';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { getWelcomeSubject } from '@/lib/email/subjects';
import { getWelcomeEmail, WELCOME_SERIES_LENGTH } from '@/lib/email/welcome';
import { finalizeDueSchedules } from '@/lib/newsletter/finalize';

/**
 * Cron endpoint: sends per-subscriber daily emails.
 * Currently handles the welcome series (steps 2-3), and finalizes completed
 * newsletter schedules as a safety net.
 * Secured by CRON_SECRET (Vercel sends Authorization: Bearer <CRON_SECRET>).
 * Runs daily on the schedule configured in vercel.json.
 *
 * The CRON_EMAIL_ENABLED kill switch is checked here — when not 'true',
 * the route returns early without querying or sending anything.
 */
export async function GET(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    console.error('[cron] Unauthorized cron request');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Finalize newsletter sends Resend has completed (status → sent, segment →
  // next issue). Sends nothing, so it runs regardless of the kill switch.
  const { finalized } = await finalizeDueSchedules();
  if (finalized.length > 0) {
    console.log(`[cron] Finalized newsletter schedule(s): ${finalized.join(', ')}`);
  }

  // Kill switch: only the automated cron respects this flag.
  // Admin manual sends bypass it intentionally.
  if (process.env.CRON_EMAIL_ENABLED !== 'true') {
    console.log('[cron] Daily emails disabled (CRON_EMAIL_ENABLED !== true)');
    return NextResponse.json({ disabled: true });
  }

  console.log(`[cron] Daily emails tick at ${new Date().toISOString()}`);

  // Idempotency: only one run per calendar day
  const acquired = await acquireCronLock('daily-emails');
  if (!acquired) {
    console.log('[cron] Daily emails already ran today, skipping duplicate execution');
    return NextResponse.json({ ok: true, duplicate: true, sent: 0, skipped: 0 });
  }

  // --- Welcome series ---
  const welcomeDue = await getWelcomeDueSubscribers(WELCOME_SERIES_LENGTH);
  console.log(`[cron] Found ${welcomeDue.length} welcome-due subscriber(s)`);

  let sent = 0;
  let skipped = 0;

  for (const subscriber of welcomeDue) {
    const step = subscriber.next_step;

    const chart = parseChartRecordForEmail(subscriber.chart);
    const subject = getWelcomeSubject(step);
    const emailLabel = `welcome${step}`;
    const unsubscribeUrl = buildUnsubscribeUrl(subscriber.unsub_token, emailLabel);
    const chartUrl = `${process.env.APP_URL || 'https://www.livecorrectly.com'}/see-your-design/${subscriber.id}`;
    const emailComponent = getWelcomeEmail(step, subscriber, chart, unsubscribeUrl, chartUrl);

    if (!emailComponent) {
      skipped++;
      continue;
    }

    const result = await sendWelcomeEmail({
      to: formatEmailRecipient(subscriber.first_name, subscriber.last_name, subscriber.email),
      subject,
      react: emailComponent,
      unsubToken: subscriber.unsub_token,
      emailLabel
    });

    if (result.success) {
      await advanceEmailSeries(subscriber.id, step + 1);
      await recordEmailSend({
        subscriberId: subscriber.id,
        emailType: `welcome_${step}`,
        category: 'welcome',
        resendEmailId: result.id,
      });
      sent++;
    } else {
      skipped++;
    }
  }

  // --- Welcome series resends ---
  const resendDue = await getWelcomeResendDueSubscribers(WELCOME_SERIES_LENGTH);
  console.log(`[cron] Found ${resendDue.length} welcome-resend-due subscriber(s)`);

  for (const subscriber of resendDue) {
    const step = subscriber.welcome_resend_step!;

    const chart = parseChartRecordForEmail(subscriber.chart);
    const subject = getWelcomeSubject(step);
    const emailLabel = `welcome${step}`;
    const unsubscribeUrl = buildUnsubscribeUrl(subscriber.unsub_token, emailLabel);
    const emailComponent = getWelcomeEmail(step, subscriber, chart, unsubscribeUrl);

    if (!emailComponent) {
      skipped++;
      continue;
    }

    const result = await sendWelcomeEmail({
      to: formatEmailRecipient(subscriber.first_name, subscriber.last_name, subscriber.email),
      subject,
      react: emailComponent,
      unsubToken: subscriber.unsub_token,
      emailLabel
    });

    if (result.success) {
      const nextResendStep = step + 1;
      if (nextResendStep > WELCOME_SERIES_LENGTH) {
        await setWelcomeResendStep(subscriber.id, null); // resend complete
      } else {
        await setWelcomeResendStep(subscriber.id, nextResendStep);
      }
      await recordEmailSend({
        subscriberId: subscriber.id,
        emailType: `welcome_resend_${step}`,
        category: 'welcome',
        resendEmailId: result.id,
      });
      sent++;
    } else {
      skipped++;
    }
  }

  // --- Future: birthday emails, etc. ---

  console.log(`[cron] Done: sent=${sent} skipped=${skipped}`);
  return NextResponse.json({ ok: true, sent, skipped });
}
