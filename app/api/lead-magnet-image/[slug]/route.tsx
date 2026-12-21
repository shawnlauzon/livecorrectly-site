import { NextRequest, NextResponse } from 'next/server';
import { getLeadMagnetBySlug, getSubscriberById } from '@/lib/db';
import { renderOgImage } from '@/lib/og-image';
import { leadMagnetImage } from '@/lib/newsletter/lead-magnet-image';
import { resolveLeadMagnetReader } from '@/lib/newsletter/lead-magnet-reader';
import { isSubscriberId } from '@/lib/subscriber-cookie';

// An edit to the title or image, or a new reader, must show in new link previews
export const dynamic = 'force-dynamic';

/**
 * GET /api/lead-magnet-image/<slug>[?s=<subscriber id>]
 *
 * A lead magnet's link-preview image: its title, its image beside it when it
 * has one, and on a reader's own link (`?s=`) "for <name>", the name the page
 * shows under its title. A file-based opengraph-image can't do that: it never
 * sees the page's query. The page's metadata points here (generateMetadata).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const leadMagnet = await getLeadMagnetBySlug((await params).slug);
  if (!leadMagnet) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const s = request.nextUrl.searchParams.get('s');
  const reader = isSubscriberId(s)
    ? await resolveLeadMagnetReader({ linkId: s, rememberedId: null }, getSubscriberById)
    : null;

  return renderOgImage(leadMagnet.subject, {
    ...(reader ? { forName: reader.name } : {}),
    ...(leadMagnetImage(leadMagnet.metadata.image) ? { photo: leadMagnetImage(leadMagnet.metadata.image) } : {}),
  });
}
