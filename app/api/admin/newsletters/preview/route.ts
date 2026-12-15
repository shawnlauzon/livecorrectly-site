import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import { getSubscriberById, getNewsletterEngagement, getNewsletterPublication } from '@/lib/db';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import type { EngagementData } from '@/lib/newsletter/resolve';
import { renderNewsletterEmail } from '@/lib/newsletter/email-template';
import { getUpcomingNote } from '@/lib/newsletter/notes';

/**
 * POST /api/admin/newsletters/preview
 *
 * Resolve Liquid tags in editor HTML for a specific subscriber.
 * Used by the admin newsletter editor's live preview pane.
 *
 * Body: { html: string, subscriberId: string, newsletterNumber?: number, postscripts?: string[], slug?: string, oneOff?: boolean }
 *
 * `slug` is the slug as typed in the editor: with one, the preview shows the
 * automatic share line and {{share_url}} shares the issue's web page.
 * `oneOff` is the editor's "Send as" setting: a one-off is previewed, as it is
 * sent, without the Permission Slip masthead or the automatic library block.
 * Returns: { html: string, noteDate: string | null }
 *
 * The earliest note dated today or later is shown above the body (an issue being
 * written will usually carry it); `noteDate` tells the pane which note that is.
 *
 * Auth: Bearer <ADMIN_PASSWORD>
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { html, subscriberId, newsletterNumber, postscripts, slug, oneOff } = body as {
    html?: string;
    subscriberId?: string;
    newsletterNumber?: number;
    postscripts?: string[];
    /** The slug as typed in the editor (may be unsaved); decides the share link */
    slug?: string | null;
    oneOff?: boolean;
  };
  const share = { slug: slug?.trim() || null, newsletterNumber: newsletterNumber ?? 0 };

  if (!html || !subscriberId) {
    return NextResponse.json(
      { error: 'html and subscriberId are required' },
      { status: 400 },
    );
  }

  const subscriber = await getSubscriberById(subscriberId);
  if (!subscriber) {
    return NextResponse.json({ error: 'Subscriber not found' }, { status: 404 });
  }

  const chart = subscriber.chart?.chart ? parseChartRecordForEmail(subscriber.chart) : null;

  // Load engagement data for newsletter conditionals (opened/sent checks)
  const engagementMap = await getNewsletterEngagement(subscriberId);
  const engagement: EngagementData = { newsletters: engagementMap };

  const resolved = await resolveNewsletterHtml(html, {
    chart,
    mode: 'email',
    firstName: subscriber.first_name,
    lastName: subscriber.last_name ?? '',
    email: subscriber.email,
    subscriberId,
    newsletterNumber: newsletterNumber ?? 0,
    slug: share.slug,
    engagement,
  });

  const publication = await getNewsletterPublication(1);
  const note = publication ? await getUpcomingNote(1, publication.timezone) : null;

  const ps = await Promise.all((postscripts?.filter(Boolean) ?? []).map((p: string) => resolveNewsletterHtml(p, {
    chart,
    mode: 'email',
    firstName: subscriber.first_name,
    lastName: subscriber.last_name ?? '',
    email: subscriber.email,
    subscriberId,
    newsletterNumber: newsletterNumber ?? 0,
    slug: share.slug,
    engagement,
  })));

  const chromed = renderNewsletterEmail({
    bodyHtml: resolved,
    unsubscribeUrl: '#',
    ps,
    note: note?.body,
    oneOff: oneOff === true,
    library: { subscriberId, newsletterNumber: newsletterNumber ?? 0 },
    share,
  });

  return NextResponse.json({ html: chromed, noteDate: note?.sendDate ?? null });
}
