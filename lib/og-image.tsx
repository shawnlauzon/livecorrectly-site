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

/**
 * A link-preview image: the page's heading in Fraunces, with the wordmark.
 * `forName` adds a "for <name>" line under the heading (a reader's own lead
 * magnet); `photo` puts that image beside the text, like a cover.
 */
export async function renderOgImage(
  heading: string,
  { forName, photo }: { forName?: string; photo?: string } = {},
): Promise<ImageResponse> {
  const fraunces = await readFile(path.join(process.cwd(), 'assets/fonts/Fraunces-Regular.ttf'));
  const padding = 88;
  const photoWidth = 380;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: GROUND, fontFamily: 'Fraunces' }}>
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: photo ? `${padding}px 56px ${padding}px 96px` : `${padding}px 96px`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: photo ? 64 : 76, lineHeight: 1.08, letterSpacing: '-0.015em', color: INK, maxWidth: 960 }}>
              {heading}
            </div>
            {forName && (
              <div style={{ display: 'flex', marginTop: 28, fontSize: 44, letterSpacing: '-0.01em', color: PLUM }}>
                for {forName}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ width: 120, height: 2, background: STONE_LINE, marginBottom: 28 }} />
            <div style={{ display: 'flex', fontSize: 40, letterSpacing: '-0.02em', color: INK }}>
              Live&nbsp;<span style={{ color: PLUM }}>Correctly</span>
            </div>
          </div>
        </div>
        {photo && (
          <div style={{ display: 'flex', padding: `${padding - 24}px 72px ${padding - 24}px 0` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the image renderer takes only a plain img */}
            <img
              src={photo}
              alt=""
              width={photoWidth}
              height={OG_SIZE.height - 2 * (padding - 24)}
              style={{ objectFit: 'cover', borderRadius: 16 }}
            />
          </div>
        )}
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: 'Fraunces', data: fraunces, weight: 400, style: 'normal' }] },
  );
}
