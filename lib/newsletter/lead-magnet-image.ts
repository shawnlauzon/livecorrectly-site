import { isUploadedImageUrl } from './image-link';
import { ownHosts } from './issue-link';

/**
 * A lead magnet's image, only when it is one uploaded in the editor: the
 * landing page (next/image serves no other host) and the link preview use it.
 * Server only (ownHosts() reads APP_URL).
 */
export function leadMagnetImage(image: string | undefined): string | undefined {
  return image && isUploadedImageUrl(image, ownHosts()) ? image : undefined;
}

/**
 * The first paragraph of a lead magnet's pitch, for the plain address's link
 * preview, split after its first sentence: the image shows the first sentence
 * large and the rest smaller. The app's own text under the preview already
 * shows the title, so the image says something else. Blank lines separate
 * paragraphs; a paragraph with no sentence end is all first sentence.
 */
export function pitchPreviewLines(pitch: string | undefined): { lead: string; rest?: string } | undefined {
  const paragraph = pitch?.trim().split(/\n\s*\n/)[0]?.trim();
  if (!paragraph) return undefined;
  const lead = paragraph.match(/^[\s\S]*?[.!?…]+["'”’)]*(?=\s|$)/)?.[0] ?? paragraph;
  const rest = paragraph.slice(lead.length).trim();
  return rest ? { lead, rest } : { lead };
}
