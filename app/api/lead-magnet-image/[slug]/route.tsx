import { NextRequest, NextResponse } from 'next/server';
import { getLeadMagnetByOldSlug, getLeadMagnetBySlug, getSubscriberById } from '@/lib/db';
import { renderOgImage } from '@/lib/og-image';
import { leadMagnetImage, pitchPreviewLines } from '@/lib/newsletter/lead-magnet-image';
import { resolveLeadMagnetReader } from '@/lib/newsletter/lead-magnet-reader';
import { isSubscriberId } from '@/lib/subscriber-cookie';

// An edit to the title or image, or a new reader, must show in new link previews
export const dynamic = 'force-dynamic';

/**
 * GET /api/lead-magnet-image/<slug>[?s=<subscriber id>]
 *
 * A lead magnet's link-preview image, with its image beside the text when it
 * has one. On a reader's own link (`?s=`): the title and "for <name>", as the
 * page shows them. Otherwise the first paragraph of its pitch, its first
 * sentence large and the rest smaller (the title when it has none), since apps print the title under the image anyway. A
 * file-based opengraph-image can't do that: it never sees the page's query. The page's metadata points here (generateMetadata).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // A renamed lead magnet keeps its old address, and issues already sent
  // still ask for their image there
  const leadMagnet = (await getLeadMagnetBySlug(slug)) ?? (await getLeadMagnetByOldSlug(slug));
  if (!leadMagnet) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const s = request.nextUrl.searchParams.get('s');
  const reader = isSubscriberId(s)
    ? await resolveLeadMagnetReader({ linkId: s, rememberedId: null }, getSubscriberById)
    : null;

  const photo = leadMagnetImage(leadMagnet.metadata.image);
  const pitch = reader ? undefined : pitchPreviewLines(leadMagnet.metadata.landingPitch);
  return renderOgImage(pitch?.lead ?? leadMagnet.subject, {
    ...(pitch?.rest ? { subheading: pitch.rest } : {}),
    ...(reader ? { forName: reader.name } : {}),
    ...(photo ? { photo } : {}),
  });
}
