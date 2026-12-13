import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { LANDING } from '@/lib/landing/content';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = LANDING.design.heading;

export default function Image() {
  return renderOgImage(alt);
}
