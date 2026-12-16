/**
 * Shrinks a newsletter image in the browser before it's uploaded.
 *
 * Email clients show images at about 600px wide, so a camera or stock photo
 * (often several MB) is far bigger than any reader needs, and too big for the
 * upload route. Images wider than MAX_IMAGE_WIDTH (2× that, for sharp screens)
 * are scaled down to it and re-encoded in their own format.
 */

export const MAX_IMAGE_WIDTH = 1200;
const QUALITY = 0.85;

/**
 * Formats the browser can redraw and write back. GIF is left out because a
 * canvas keeps only an animation's first frame; AVIF because browsers can't
 * encode it.
 */
const SHRINKABLE: Record<string, number | undefined> = {
  'image/jpeg': QUALITY,
  'image/webp': QUALITY,
  'image/png': undefined, // lossless: quality doesn't apply
};

export interface Size {
  width: number;
  height: number;
}

/** Decodes an image and redraws it at a size, in the browser. */
export interface ImageCodec {
  decode(file: File): Promise<Size>;
  encode(image: Size, size: Size, type: string, quality?: number): Promise<Blob>;
}

/** The size to scale to, or null if the image is already narrow enough. */
export function scaledSize(image: Size, maxWidth: number): Size | null {
  if (image.width <= maxWidth) return null;
  return { width: maxWidth, height: Math.round((image.height * maxWidth) / image.width) };
}

const browserCodec: ImageCodec = {
  decode: (file) => createImageBitmap(file),
  async encode(image, size, type, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');
    context.drawImage(image as ImageBitmap, 0, 0, size.width, size.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image'))),
        type,
        quality,
      );
    });
  },
};

/** The file to upload: a smaller copy of a wide image, otherwise the file itself. */
export async function shrinkImage(file: File, codec: ImageCodec = browserCodec): Promise<File> {
  if (!(file.type in SHRINKABLE)) return file;

  const image = await codec.decode(file);
  const size = scaledSize(image, MAX_IMAGE_WIDTH);
  if (!size) return file;

  const blob = await codec.encode(image, size, file.type, SHRINKABLE[file.type]);
  if (blob.size >= file.size) return file;
  return new File([blob], file.name, { type: file.type });
}

/**
 * The message for a failed upload. The route answers with JSON, but Vercel
 * refuses some requests (too large, timed out) before the route runs, with
 * a plain-text page.
 */
export async function uploadErrorMessage(res: Response): Promise<string> {
  const fallback = `Upload failed (${res.status})`;
  try {
    const body = await res.json();
    return typeof body?.error === 'string' ? body.error : fallback;
  } catch {
    // Not JSON: Vercel's own error page. The status says what happened.
    return fallback;
  }
}
