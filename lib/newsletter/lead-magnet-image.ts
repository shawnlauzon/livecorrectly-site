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
