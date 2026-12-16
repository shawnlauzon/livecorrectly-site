import { describe, it, expect } from 'vitest';
import { isUploadedImageUrl } from '@/lib/newsletter/image-link';

const HOSTS = new Set(['livecorrectly.com']);

describe('isUploadedImageUrl', () => {
  it.each([
    'https://www.livecorrectly.com/i/newsletter-images/a.jpg',
    'http://LIVECORRECTLY.com/i/x.png',
  ])('is true for an upload: %s', (href) => {
    expect(isUploadedImageUrl(href, HOSTS)).toBe(true);
  });

  it('accepts another own host, e.g. local development', () => {
    expect(isUploadedImageUrl('http://localhost:3000/i/b.png', new Set(['localhost:3000']))).toBe(true);
  });

  it.each([
    ['a relative address', '/i/x.png'],
    ['another site', 'https://example.com/i/x.png'],
    ['an issue page', 'https://www.livecorrectly.com/newsletter/x'],
    ['a path that only starts like /i', 'https://www.livecorrectly.com/image/x'],
    ['a mailto link', 'mailto:a@b.c'],
    ['an empty address', ''],
  ])('is false for %s', (_why, href) => {
    expect(isUploadedImageUrl(href, HOSTS)).toBe(false);
  });
});
