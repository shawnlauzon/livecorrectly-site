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
 * The first sentence of a lead magnet's pitch, for its link preview: the
 * app's own text under the preview already shows the title, so the image
 * says something else. A first paragraph with no sentence end is used whole.
 */
export function pitchFirstSentence(pitch: string | undefined): string | undefined {
  const paragraph = pitch?.trim().split(/\n\s*\n/)[0]?.trim();
  if (!paragraph) return undefined;
  return paragraph.match(/^[\s\S]*?[.!?…]+["'”’)]*(?=\s|$)/)?.[0] ?? paragraph;
}
