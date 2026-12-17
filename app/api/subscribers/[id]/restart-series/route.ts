import { NextRequest, NextResponse } from 'next/server';
import { getSubscriberById, advanceEmailSeries, setWelcomeResendStep } from '@/lib/db';
import { sendWelcomeEmail, sendAdminNotification, formatEmailRecipient, buildUnsubscribeUrl } from '@/lib/email/send';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { getWelcomeSubject } from '@/lib/email/subjects';
import { getWelcomeEmail, WELCOME_SERIES_LENGTH } from '@/lib/email/welcome';
import { isAdminRequest } from '@/lib/admin-marker';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Basic UUID format check
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      id
    )
  ) {
    return NextResponse.json({ error: 'Invalid ID format' }, { status: 400 });
  }
  // The admin following a reader's link (see lib/admin-marker.ts): change nothing for the reader
  if (isAdminRequest(request)) return NextResponse.json({ ok: true, adminPreview: true });

  try {
    const subscriber = await getSubscriberById(id);

    if (!subscriber) {
      return NextResponse.json(
        { error: 'Subscriber not found' },
        { status: 404 }
      );
    }

    if (subscriber.email_status !== 'active') {
      return NextResponse.json(
        { error: 'Subscriber is not active' },
        { status: 422 }
      );
    }

    // Queue Welcome2 for the daily cron.
    // If subscriber is past the welcome series (in newsletter phase), use the
    // resend column to preserve their newsletter position. Otherwise, reset
    // next_step directly (no newsletter position to lose).
    if (subscriber.next_step > WELCOME_SERIES_LENGTH) {
      await setWelcomeResendStep(id, 2);
    } else {
      await advanceEmailSeries(id, 2);
    }

    // Immediately send Welcome1 (matching the initial signup flow)
    const chartData = parseChartRecordForEmail(subscriber.chart);
    const appUrl = process.env.APP_URL ?? 'https://www.livecorrectly.com';
    const chartUrl = `${appUrl}/see-your-design/${subscriber.id}`;
    const emailLabel = 'welcome1';
    const unsubscribeUrl = buildUnsubscribeUrl(subscriber.unsub_token, emailLabel);
    const subject = getWelcomeSubject(1);
    const emailComponent = getWelcomeEmail(
      1, subscriber, chartData, unsubscribeUrl, chartUrl
    );

    if (!emailComponent) {
      return NextResponse.json(
        { error: 'Email template not found' },
        { status: 500 }
      );
    }

    const result = await sendWelcomeEmail({
      to: formatEmailRecipient(subscriber.first_name, subscriber.last_name, subscriber.email),
      subject,
      react: emailComponent,
      unsubToken: subscriber.unsub_token,
      emailLabel
    });

    if (result.success) {
      console.log(`[restart-series] Sent Welcome1 to ${subscriber.email} (id=${result.id})`);

      // Admin notification — fire-and-forget, failure must never block the restart
      if (process.env.RESEND_API_KEY) {
        sendAdminNotification(subscriber, chartData.type, true).catch((err) => {
          console.error(`[restart-series] Failed to send admin notification for ${subscriber.email}:`, err);
        });
      }

      return NextResponse.json({ ok: true });
    } else {
      console.warn(`[restart-series] Welcome1 not sent to ${subscriber.email}`);
      return NextResponse.json(
        { error: 'Failed to send email' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error restarting email series:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
