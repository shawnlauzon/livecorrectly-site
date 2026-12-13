import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

/** LinkedIn's recommended link-preview size. */
export const OG_SIZE = { width: 1200, height: 627 };

// Colours copied from app/globals.css (--ground, --ink, --plum, --stone-line):
// the image renderer can't read CSS variables.
const GROUND = '#FAF8F4';
const INK = '#12262A';
const PLUM = '#8C4A6B';
const STONE_LINE = '#C9C2B4';

/** A link-preview image: the page's heading in Fraunces, with the wordmark. */
export async function renderOgImage(heading: string): Promise<ImageResponse> {
  const fraunces = await readFile(path.join(process.cwd(), 'assets/fonts/Fraunces-Regular.ttf'));
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: GROUND,
          padding: '88px 96px',
          fontFamily: 'Fraunces',
        }}
      >
        <div style={{ display: 'flex', fontSize: 76, lineHeight: 1.08, letterSpacing: '-0.015em', color: INK, maxWidth: 960 }}>
          {heading}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ width: 120, height: 2, background: STONE_LINE, marginBottom: 28 }} />
          <div style={{ display: 'flex', fontSize: 40, letterSpacing: '-0.02em', color: INK }}>
            Live&nbsp;<span style={{ color: PLUM }}>Correctly</span>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: 'Fraunces', data: fraunces, weight: 400, style: 'normal' }] },
  );
}
