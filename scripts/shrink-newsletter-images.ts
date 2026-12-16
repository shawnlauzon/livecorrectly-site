/**
 * One-time: shrink newsletter images uploaded before the editor shrank them
 * itself (app/admin/newsletters/[id]/[number]/shrink-image.ts), by the same
 * rule: wider than MAX_IMAGE_WIDTH → scaled to it, same format, 85% quality.
 * GIF and AVIF are left alone, as is any copy that wouldn't be smaller.
 *
 * Dry run (default): downloads each image to a temp folder, reports its
 * size before and after and which issues use it. Changes nothing.
 *   npx tsx --env-file=.env.local scripts/shrink-newsletter-images.ts
 *
 * Apply: first saves every original to --backup <dir>, then overwrites each
 * shrunk image at its own address, so every issue (and every sent email,
 * which loads it through /i/…) gets the smaller copy.
 *   npx tsx --env-file=.env.local scripts/shrink-newsletter-images.ts --apply --backup <dir>
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { list, put } from '@vercel/blob';
import { neon } from '@neondatabase/serverless';
import sharp from 'sharp';
import { MAX_IMAGE_WIDTH } from '../app/admin/newsletters/[id]/[number]/shrink-image';

const PREFIX = 'newsletter-images/';
const QUALITY = 85;

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const backupIndex = args.indexOf('--backup');
const backupDir = backupIndex >= 0 ? args[backupIndex + 1] : undefined;

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error('BLOB_READ_WRITE_TOKEN is required');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
if (apply && !backupDir) {
  console.error('--apply needs --backup <dir>: originals are saved there before anything is overwritten');
  process.exit(1);
}

type Format = 'jpeg' | 'png' | 'webp';
const FORMATS: Record<string, Format> = { jpeg: 'jpeg', png: 'png', webp: 'webp' };

async function shrink(bytes: Buffer): Promise<{ out: Buffer; width: number; format: Format } | null> {
  const meta = await sharp(bytes).metadata();
  const format = meta.format ? FORMATS[meta.format] : undefined;
  if (!format || !meta.width) return null;
  // Width as displayed: EXIF orientations 5–8 swap width and height.
  const width = meta.orientation && meta.orientation >= 5 ? meta.height! : meta.width;
  if (width <= MAX_IMAGE_WIDTH) return null;

  // rotate() applies EXIF orientation, as the browser does when it draws.
  const pipeline = sharp(bytes).rotate().resize({ width: MAX_IMAGE_WIDTH });
  const out =
    format === 'jpeg' ? await pipeline.jpeg({ quality: QUALITY }).toBuffer()
    : format === 'webp' ? await pipeline.webp({ quality: QUALITY }).toBuffer()
    : await pipeline.png().toBuffer();
  return { out, width, format };
}

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const issues = (await sql`SELECT number, row_to_json(i)::text AS row FROM newsletter_issues i`) as {
    number: number;
    row: string;
  }[];

  const blobs = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  blobs.sort((a, b) => b.size - a.size);

  if (backupDir) await mkdir(backupDir, { recursive: true });

  let before = 0;
  let after = 0;
  let changed = 0;
  for (const blob of blobs) {
    const usedBy = issues.filter((i) => i.row.includes(blob.pathname)).map((i) => i.number);
    const used = usedBy.length ? `issue ${usedBy.join(', ')}` : 'not in any issue';

    const res = await fetch(blob.url);
    if (!res.ok) throw new Error(`Download failed for ${blob.pathname}: ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());

    const result = await shrink(bytes);
    if (!result || result.out.length >= bytes.length) {
      const why = result ? 'no smaller' : 'kept';
      console.log(`${kb(bytes.length).padStart(8)}  ${why.padEnd(19)}  ${blob.pathname}  (${used})`);
      continue;
    }

    changed++;
    before += bytes.length;
    after += result.out.length;
    console.log(
      `${kb(bytes.length).padStart(8)} → ${kb(result.out.length).padStart(7)}  ` +
        `${String(result.width).padStart(5)}px → ${MAX_IMAGE_WIDTH}  ${blob.pathname}  (${used})`,
    );

    if (apply) {
      await writeFile(join(backupDir!, blob.pathname.slice(PREFIX.length)), bytes);
      await put(blob.pathname, result.out, {
        access: 'public',
        contentType: `image/${result.format}`,
        addRandomSuffix: false,
        allowOverwrite: true,
      });
    }
  }

  console.log(
    `\n${changed} of ${blobs.length} images ${apply ? 'shrunk' : 'would shrink'}: ` +
      `${(before / 1024 / 1024).toFixed(1)} MB → ${(after / 1024 / 1024).toFixed(1)} MB` +
      (apply ? `\nOriginals saved in ${backupDir}` : '\nDry run: nothing changed.'),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
