import { NextRequest, NextResponse } from 'next/server';
import { getSubscriberByUnsubToken, updateEmailStatus, recordEmailEvent } from '@/lib/db';
import { unsubscribeContactInResend } from '@/lib/resend/contacts';
import { CONSENT_STORAGE_KEY } from '@/lib/consent';
import { ADMIN_PREVIEW_COPY, isAdminRequest } from '@/lib/admin-marker';

/**
 * Unsubscribe endpoint.
 *
 * GET ?token=<uuid> — browser click from email link.
 * POST — RFC 8058 one-click unsubscribe (mail client auto-post).
 *
 * Both return a generic confirmation regardless of whether the token exists,
 * to avoid leaking email address existence.
 */

function confirmationHtml(campaign: string | null): string {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const safeCampaign = (campaign ?? 'unknown').replace(/'/g, "\\'");
  const gaScript = gaId ? `
  <script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>
  <script>
    window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
    gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_personalization:'denied',ad_user_data:'denied'});
    gtag('js',new Date());gtag('config','${gaId}');
    try{if(localStorage.getItem('${CONSENT_STORAGE_KEY}')==='granted')gtag('consent','update',{analytics_storage:'granted'})}catch(e){}
    gtag('event','email_unsubscribe',{campaign:'${safeCampaign}'});
  </script>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Unsubscribed</title>${gaScript}</head>
<body style="font-family: sans-serif; max-width: 480px; margin: 80px auto; text-align: center;">
  <h1>You've been unsubscribed</h1>
  <p>You won't receive any more emails from Live Correctly.</p>
</body>
</html>`;
}

/** The unsubscribe page for the admin browser: nothing changed, no analytics. */
function adminPreviewHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Admin preview</title></head>
<body style="font-family: sans-serif; max-width: 480px; margin: 80px auto; text-align: center;">
  <p>${ADMIN_PREVIEW_COPY.notUnsubscribed}</p>
</body>
</html>`;
}

async function handleUnsubscribe(token: string | null, from: string | null): Promise<void> {
  if (!token) return;

  const subscriber = await getSubscriberByUnsubToken(token);
  if (subscriber && subscriber.email_status === 'active') {
    await updateEmailStatus(subscriber.id, 'unsubscribed');

    // Record unsubscribe event with attribution from utm_campaign
    await recordEmailEvent({
      subscriberId: subscriber.id,
      eventType: 'unsubscribe',
      emailType: from ?? 'unknown',
    });

    console.log(`[unsubscribe] Unsubscribed subscriber ${subscriber.id} (from=${from ?? 'unknown'})`);

    // Sync to Resend so they're excluded from future sends
    try {
      await unsubscribeContactInResend(subscriber.email);
    } catch (err) {
      console.error(`[unsubscribe] Failed to sync unsubscribe to Resend for ${subscriber.email}:`, err);
    }
  }
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  const from = request.nextUrl.searchParams.get('utm_campaign');

  // The admin clicking a reader's unsubscribe link (e.g. in the preview): they stay subscribed
  if (isAdminRequest(request)) {
    return new NextResponse(adminPreviewHtml(), { status: 200, headers: { 'Content-Type': 'text/html' } });
  }

  await handleUnsubscribe(token, from);

  return new NextResponse(confirmationHtml(from), {
    status: 200,
    headers: { 'Content-Type': 'text/html' }
  });
}

export async function POST(request: NextRequest) {
  // RFC 8058: one-click POST goes to the full URL including query params
  let token = request.nextUrl.searchParams.get('token');
  const from = request.nextUrl.searchParams.get('utm_campaign');

  if (!token) {
    try {
      const formData = await request.formData();
      token = formData.get('token') as string | null;
    } catch {
      // Not form data — try JSON
      try {
        const body = await request.json();
        token = body.token ?? null;
      } catch {
        // No parseable body — token stays null
      }
    }
  }

  await handleUnsubscribe(token, from);
  return new NextResponse(null, { status: 200 });
}
