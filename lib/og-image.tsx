import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { HOME_HEADING } from './home-heading';

/** LinkedIn's recommended link-preview size. */
export const OG_SIZE = { width: 1200, height: 627 };

// Colours copied from app/globals.css (--ground, --ink, --plum, --stone-line):
// the image renderer can't read CSS variables.
const GROUND = '#FAF8F4';
const INK = '#12262A';
const PLUM = '#8C4A6B';
const STONE_LINE = '#C9C2B4';

/** A subheading's size, as a share of the heading's. */
export const SUBHEADING_SCALE = 0.6;

/**
 * The heading's font size: as large as the design allows (`max`), smaller for
 * longer text so it stays clear of the wordmark. A subheading, set at
 * SUBHEADING_SCALE of it, takes that share squared of the room per character.
 * Fraunces averages about half an em a character; lines are 1.08em; the 0.8
 * leaves room for word wrap.
 */
export function headingFontSize(
  text: string,
  { width, height, max }: { width: number; height: number; max: number },
  subheading = '',
): number {
  const ems = Math.max(text.length + subheading.length * SUBHEADING_SCALE ** 2, 1);
  const fit = Math.sqrt((0.8 * width * height) / (0.5 * 1.08 * ems));
  return Math.max(28, Math.min(max, Math.floor(fit)));
}

/**
 * The link-preview image the home page, /work and /design share: the home
 * heading beside the hero photo. The photo is read from disk as a data URI
 * (the image renderer can't load a site path).
 */
export async function renderSiteOgImage(): Promise<ImageResponse> {
  const photo = await readFile(path.join(process.cwd(), 'public/hero-photo.jpg'));
  return renderOgImage(SITE_OG_ALT, { photo: `data:image/jpeg;base64,${photo.toString('base64')}` });
}

/** The shared image's words, also its alt text. */
export const SITE_OG_ALT = `${HOME_HEADING.first} ${HOME_HEADING.turn}`;

/**
 * A link-preview image: the page's heading in Fraunces, with the wordmark.
 * `subheading` follows it on its own line, smaller, in Karla (the site's
 * body font): the rest of a paragraph whose first sentence is the heading.
 * `forName` adds a "for <name>" line under the heading (a reader's own lead
 * magnet); `photo` puts that image beside the text, like a cover.
 */
export async function renderOgImage(
  heading: string,
  { subheading, forName, photo }: { subheading?: string; forName?: string; photo?: string } = {},
): Promise<ImageResponse> {
  // Literal paths, so the deployment's file tracing includes the fonts
  const [fraunces, karla] = await Promise.all([
    readFile(path.join(process.cwd(), 'assets/fonts/Fraunces-Regular.ttf')),
    readFile(path.join(process.cwd(), 'assets/fonts/Karla-Regular.ttf')),
  ]);
  const padding = 88;
  const photoWidth = 380;
  // The text column, and the height above the wordmark (rule and gap, the
  // subheading's gap, the "for" line when there is one)
  const subheadingGap = 20;
  const fontSize = headingFontSize(heading, {
    width: photo ? OG_SIZE.width - 96 - 56 - photoWidth - 72 : OG_SIZE.width - 2 * 96,
    height: OG_SIZE.height - 2 * padding - 110 - (subheading ? subheadingGap : 0) - (forName ? 76 : 0),
    max: photo ? 64 : 76,
  }, subheading);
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
            <div style={{ display: 'flex', fontSize, lineHeight: 1.08, letterSpacing: '-0.015em', color: INK, maxWidth: 960 }}>
              {heading}
            </div>
            {subheading && (
              <div
                style={{
                  display: 'flex',
                  marginTop: subheadingGap,
                  fontFamily: 'Karla',
                  fontSize: Math.round(fontSize * SUBHEADING_SCALE),
                  lineHeight: 1.2,
                  color: INK,
                  maxWidth: 960,
                }}
              >
                {subheading}
              </div>
            )}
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
    { ...OG_SIZE, fonts: [
      { name: 'Fraunces', data: fraunces, weight: 400, style: 'normal' },
      { name: 'Karla', data: karla, weight: 400, style: 'normal' },
    ] },
  );
}
