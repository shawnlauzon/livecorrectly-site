import { describe, it, expect } from 'vitest';
import {
  MAX_IMAGE_WIDTH,
  scaledSize,
  shrinkImage,
  uploadErrorMessage,
  type ImageCodec,
} from '@/app/admin/newsletters/[id]/[number]/shrink-image';

function fileOf(type: string, bytes: number, name = 'photo'): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

/** A stand-in for the browser's decoder and canvas, which happy-dom lacks. */
function fakeCodec(width: number, height: number, encodedBytes: number) {
  const calls: { width: number; height: number; type: string; quality?: number }[] = [];
  const codec: ImageCodec = {
    decode: async () => ({ width, height }),
    encode: async (_image, size, type, quality) => {
      calls.push({ ...size, type, quality });
      return new Blob([new Uint8Array(encodedBytes)], { type });
    },
  };
  return { codec, calls };
}

describe('scaledSize', () => {
  it('scales a wide image down to the maximum width, keeping its shape', () => {
    expect(scaledSize({ width: 4000, height: 3000 }, 1200)).toEqual({ width: 1200, height: 900 });
  });

  it('returns null for an image already narrow enough', () => {
    expect(scaledSize({ width: 1200, height: 5000 }, 1200)).toBeNull();
  });
});

describe('shrinkImage', () => {
  it('shrinks a wide JPEG to the maximum width as a JPEG at 85% quality', async () => {
    const { codec, calls } = fakeCodec(6000, 4000, 300_000);
    const out = await shrinkImage(fileOf('image/jpeg', 6_500_000, 'beach.jpg'), codec);
    expect(calls).toEqual([{ width: MAX_IMAGE_WIDTH, height: 800, type: 'image/jpeg', quality: 0.85 }]);
    expect(out.size).toBe(300_000);
    expect(out.type).toBe('image/jpeg');
    expect(out.name).toBe('beach.jpg');
  });

  it('keeps a PNG a PNG, so transparency survives', async () => {
    const { codec, calls } = fakeCodec(2400, 1200, 500_000);
    const out = await shrinkImage(fileOf('image/png', 3_000_000, 'logo.png'), codec);
    expect(calls[0]).toMatchObject({ type: 'image/png', width: 1200, height: 600 });
    expect(out.type).toBe('image/png');
  });

  it('keeps a WebP a WebP', async () => {
    const { codec, calls } = fakeCodec(2400, 1200, 200_000);
    await shrinkImage(fileOf('image/webp', 1_000_000), codec);
    expect(calls[0]).toMatchObject({ type: 'image/webp', quality: 0.85 });
  });

  it('leaves a GIF alone, since redrawing it would keep only its first frame', async () => {
    const { codec, calls } = fakeCodec(2400, 1200, 1);
    const gif = fileOf('image/gif', 3_000_000);
    expect(await shrinkImage(gif, codec)).toBe(gif);
    expect(calls).toEqual([]);
  });

  it('leaves an AVIF alone, since the browser cannot write one', async () => {
    const { codec, calls } = fakeCodec(2400, 1200, 1);
    const avif = fileOf('image/avif', 3_000_000);
    expect(await shrinkImage(avif, codec)).toBe(avif);
    expect(calls).toEqual([]);
  });

  it('leaves an image already narrow enough alone', async () => {
    const { codec, calls } = fakeCodec(800, 600, 1);
    const small = fileOf('image/jpeg', 100_000);
    expect(await shrinkImage(small, codec)).toBe(small);
    expect(calls).toEqual([]);
  });

  it('keeps the original when the shrunk copy would be no smaller', async () => {
    const { codec } = fakeCodec(2400, 1200, 200_000);
    const original = fileOf('image/png', 150_000);
    expect(await shrinkImage(original, codec)).toBe(original);
  });
});

describe('uploadErrorMessage', () => {
  it("uses the route's JSON error", async () => {
    const res = new Response(JSON.stringify({ error: 'Invalid file type' }), { status: 400 });
    expect(await uploadErrorMessage(res)).toBe('Invalid file type');
  });

  it('names the status when the reply is not JSON', async () => {
    const res = new Response('Request Entity Too Large', { status: 413 });
    expect(await uploadErrorMessage(res)).toBe('Upload failed (413)');
  });

  it('names the status when the JSON has no error', async () => {
    const res = new Response('{}', { status: 500 });
    expect(await uploadErrorMessage(res)).toBe('Upload failed (500)');
  });
});
