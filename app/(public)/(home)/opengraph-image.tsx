import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { HOME_HEADING } from '@/lib/home-heading';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `${HOME_HEADING.first} ${HOME_HEADING.turn}`;

export default function Image() {
  return renderOgImage(alt);
}
