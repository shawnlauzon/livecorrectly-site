import { notFound } from 'next/navigation';
import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { getLeadMagnetBySlug } from '@/lib/db';

export const size = OG_SIZE;
export const contentType = 'image/png';
// An edit to the title must show in new link previews
export const dynamic = 'force-dynamic';

/** A lead magnet's link preview: its title, like the landing pages'. */
export default async function Image({ params }: { params: Promise<{ leadMagnet: string }> }) {
  const leadMagnet = await getLeadMagnetBySlug((await params).leadMagnet);
  if (!leadMagnet) notFound();
  return renderOgImage(leadMagnet.subject);
}
