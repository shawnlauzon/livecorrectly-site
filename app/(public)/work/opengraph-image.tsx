import { OG_SIZE, SITE_OG_ALT, renderSiteOgImage } from '@/lib/og-image';

// The home page, /work and /design share one link-preview image
export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = SITE_OG_ALT;

export default function Image() {
  return renderSiteOgImage();
}
