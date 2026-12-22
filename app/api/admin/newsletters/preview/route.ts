import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import { getSubscriberById, getNewsletterEngagement, getNewsletterPublication, getDbNewsletterIssueFull } from '@/lib/db';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import type { EngagementData } from '@/lib/newsletter/resolve';
import { renderNewsletterEmail } from '@/lib/newsletter/email-template';
import { getUpcomingNote } from '@/lib/newsletter/notes';
import { renderIssueBodyForWeb, renderPostscriptsForWeb } from '@/lib/newsletter/web';

/**
 * POST /api/admin/newsletters/preview
 *
 * Resolve Liquid tags in editor HTML for a specific subscriber.
 * Used by the admin newsletter editor's live preview pane.
 *
 * Body: { html: string, subscriberId: string, newsletterNumber?: number, postscripts?: string[], slug?: string, oneOff?: boolean, leadMagnet?: boolean }
 *
 * `slug` is the slug as typed in the editor: with one, the preview shows the
 * automatic share line and {{share_url}} shares the issue's web page.
 * `oneOff` is the editor's "Send as" setting: a one-off is previewed, as it is
 * sent, without the Permission Slip masthead or the automatic library block.
 * `leadMagnet` previews lead magnet `newsletterNumber` as the reader sees it at
 * its address: the web rendering of the body (renderIssueBodyForWeb), with no
 * email chrome, note, P.S. or share line.
 * `noReader` (no `subscriberId`) previews issue `newsletterNumber` as its web
 * page shows it to a visitor the site doesn't know: the web body and P.S.s
 * with the sample chart (`personalized` is "no"), returned as `ps` for the
 * pane to lay out as the page does.
 * Returns: { html: string, noteDate: string | null, ps?: string[] }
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
  const { html, subscriberId, newsletterNumber, postscripts, slug, oneOff, leadMagnet, noReader } = body as {
    html?: string;
    subscriberId?: string;
    /** The web version for a visitor the site doesn't know */
    noReader?: boolean;
    newsletterNumber?: number;
    postscripts?: string[];
    /** The slug as typed in the editor (may be unsaved); decides the share link */
    slug?: string | null;
    oneOff?: boolean;
    leadMagnet?: boolean;
  };
  const share = { slug: slug?.trim() || null, newsletterNumber: newsletterNumber ?? 0 };

  if (html && noReader === true) {
    const saved = newsletterNumber ? await getDbNewsletterIssueFull(newsletterNumber) : null;
    if (!saved || saved.leadMagnet) {
      return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
    }
    // The editor's unsaved body, slug and P.S.s, as an unknown visitor sees them
    const issue = { ...saved, bodyHtml: html, slug: share.slug, rawPs: postscripts?.filter(Boolean) ?? [] };
    const options = { useSampleChart: true, engagement: null };
    return NextResponse.json({
      html: await renderIssueBodyForWeb(issue, {}, options),
      ps: await renderPostscriptsForWeb(issue, {}, options),
      noteDate: null,
    });
  }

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

  if (leadMagnet === true) {
    const saved = newsletterNumber ? await getDbNewsletterIssueFull(newsletterNumber) : null;
    if (!saved?.leadMagnet) {
      return NextResponse.json({ error: 'Lead magnet not found' }, { status: 404 });
    }
    // The editor's unsaved body and slug, as the reader would see them
    const webHtml = await renderIssueBodyForWeb({ ...saved, bodyHtml: html, slug: share.slug }, {
      chart,
      subscriberId,
      firstName: subscriber.first_name,
      lastName: subscriber.last_name ?? undefined,
    });
    return NextResponse.json({ html: webHtml, noteDate: null });
  }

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
