import { cleanLeadMagnetMetadata, LEAD_MAGNET_IMAGE_ERROR } from '@/lib/newsletter/lead-magnet';
import { isUploadedImageUrl } from '@/lib/newsletter/image-link';
import { ownHosts } from '@/lib/newsletter/issue-link';
import { NextRequest, NextResponse } from 'next/server';
import { POSTSCRIPT_CONDITION_ERROR, postscriptHasCondition } from '@/lib/newsletter/postscripts';
import { checkAdminPassword } from '@/lib/admin-auth';
import {
  getDbNewsletterIssueFull,
  getDbNewsletterIssues,
  getAllLeadMagnets,
  updateNewsletterIssue,
  deleteNewsletterIssue,
} from '@/lib/db';
import { clearNewsletterIssueCache, type RawNewsletterIssue } from '@/lib/newsletter/loader';
import { leadMagnetSlugError } from '@/lib/newsletter/lead-magnet-slug';

/**
 * Every address a lead magnet can't take: other lead magnets' current and old
 * slugs (any publication: /<slug> is site-wide), and every newsletter issue's
 * current and old slugs. Its own old slugs
 * aren't in it, so it can go back to one.
 */
async function slugsTakenByOthers(leadMagnet: RawNewsletterIssue): Promise<string[]> {
  const [leadMagnets, issues] = await Promise.all([
    getAllLeadMagnets(),
    getDbNewsletterIssues(),
  ]);
  const others = [
    ...leadMagnets.filter(lm => lm.number !== leadMagnet.number),
    ...issues.values(),
  ];
  return others.flatMap(o => [...(o.slug ? [o.slug] : []), ...o.oldSlugs]);
}

/**
 * GET /api/admin/newsletters/[number]
 *
 * Return newsletter content for the visual editor.
 * If bodyJson exists, returns it (editor loads TipTap JSON).
 * Also returns all metadata fields for the metadata panel.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ number: string }> },
) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { number: numStr } = await params;
  const num = parseInt(numStr, 10);
  if (isNaN(num) || num < 1) {
    return NextResponse.json({ error: 'Invalid newsletter number' }, { status: 400 });
  }

  try {
    const newsletter = await getDbNewsletterIssueFull(num);
    if (!newsletter) {
      return NextResponse.json({ error: 'Newsletter not found' }, { status: 404 });
    }

    return NextResponse.json({
      number: newsletter.number,
      subject: newsletter.subject,
      preview: newsletter.preview,
      slug: newsletter.slug,
      description: newsletter.description,
      postscripts: newsletter.rawPs,
      bodyJson: newsletter.bodyJson,
      bodyHtml: newsletter.bodyHtml,
      oneOff: newsletter.oneOff,
      leadMagnet: newsletter.leadMagnet,
      metadata: newsletter.metadata,
      updatedAt: newsletter.updatedAt,
      createdAt: newsletter.createdAt,
    });
  } catch (error) {
    console.error(`[admin/newsletters/${num}] Error:`, error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * PUT /api/admin/newsletters/[number]
 *
 * Save editor content (TipTap JSON + pre-rendered HTML) and metadata.
 *
 * A lead magnet also saves `metadata` (its landing pitch, button wording and image, cleaned; an image
 * not uploaded in the editor is a 400), ignores postscripts (it has none),
 * and its slug is its public address: a slug leadMagnetSlugError() refuses is
 * a 400 with that message. A null or missing slug leaves the slug as it is.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ number: string }> },
) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { number: numStr } = await params;
  const num = parseInt(numStr, 10);
  if (isNaN(num) || num < 1) {
    return NextResponse.json({ error: 'Invalid newsletter number' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const {
      bodyJson,
      bodyHtml,
      subject,
      preview,
      slug,
      description,
      postscripts,
      metadata,
      expectedUpdatedAt,
      expectedCreatedAt,
    } = body;

    if (!bodyJson || !bodyHtml) {
      return NextResponse.json(
        { error: 'bodyJson and bodyHtml are required' },
        { status: 400 },
      );
    }

    // Decided from the lead_magnet column (via the row), never the number
    const current = await getDbNewsletterIssueFull(num);
    const leadMagnet = current?.leadMagnet === true;

    if (leadMagnet && slug != null) {
      const typed = typeof slug === 'string' ? slug : '';
      const slugError = leadMagnetSlugError(typed, { otherSlugs: await slugsTakenByOthers(current!) });
      if (slugError) {
        return NextResponse.json({ error: slugError }, { status: 400 });
      }
    }

    const cleanMetadata = leadMagnet && metadata !== undefined ? cleanLeadMagnetMetadata(metadata) : undefined;
    if (cleanMetadata?.image && !isUploadedImageUrl(cleanMetadata.image, ownHosts())) {
      return NextResponse.json({ error: LEAD_MAGNET_IMAGE_ERROR }, { status: 400 });
    }

    if (!leadMagnet && Array.isArray(postscripts) && postscripts.some((ps: unknown) => typeof ps === 'string' && postscriptHasCondition(ps))) {
      return NextResponse.json({ error: POSTSCRIPT_CONDITION_ERROR }, { status: 400 });
    }

    const result = await updateNewsletterIssue(num, {
      bodyJson,
      bodyHtml,
      subject,
      preview,
      slug,
      description,
      postscripts: leadMagnet ? undefined : postscripts,
      metadata: cleanMetadata,
    }, { updatedAt: expectedUpdatedAt, createdAt: expectedCreatedAt });

    if (result !== 'conflict' && 'movedTo' in result) {
      return NextResponse.json(
        {
          error: result.movedTo === null
            ? 'This newsletter was deleted'
            : `This newsletter is now #${result.movedTo}`,
          movedTo: result.movedTo,
        },
        { status: 409 },
      );
    }

    if (result === 'conflict') {
      return NextResponse.json(
        { error: 'Conflict: newsletter was modified by another session' },
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: true, updatedAt: result.updatedAt });
  } catch (error) {
    console.error(`[admin/newsletters/${num}] PUT error:`, error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/newsletters/[number]
 *
 * Delete an unsent newsletter issue; later series issues are renumbered down by
 * one (deleting a one-off renumbers nothing).
 * Returns 409 if this issue (or a later one) has sends or schedule history.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ number: string }> },
) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { number: numStr } = await params;
  const num = parseInt(numStr, 10);
  if (isNaN(num) || num < 1) {
    return NextResponse.json({ error: 'Invalid newsletter number' }, { status: 400 });
  }

  try {
    const result = await deleteNewsletterIssue(num);
    if (result === 'not_found') {
      return NextResponse.json({ error: 'Newsletter not found' }, { status: 404 });
    }
    if (result !== 'deleted') {
      return NextResponse.json({ error: result.blocked }, { status: 409 });
    }
    clearNewsletterIssueCache();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`[admin/newsletters/${num}] DELETE error:`, error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
