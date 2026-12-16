import { describe, it, expect } from 'vitest';
import { linkPostscript, wrapSelectionInLink } from '@/lib/newsletter/postscript-link';

describe('wrapSelectionInLink', () => {
  it('wraps the selected words in a link', () => {
    expect(wrapSelectionInLink('See the chart.', 4, 13, 'https://x/i/a.jpg')).toBe(
      'See <a href="https://x/i/a.jpg">the chart</a>.',
    );
  });

  it('wraps the whole text when all of it is selected', () => {
    expect(wrapSelectionInLink('the chart', 0, 9, 'https://x/i/a.jpg')).toBe(
      '<a href="https://x/i/a.jpg">the chart</a>',
    );
  });

  it('is null when nothing is selected', () => {
    expect(wrapSelectionInLink('See the chart.', 4, 4, 'https://x/i/a.jpg')).toBeNull();
  });

  it('escapes quotes in the address', () => {
    expect(wrapSelectionInLink('a', 0, 1, 'https://x/i/"a.jpg')).toBe('<a href="https://x/i/&quot;a.jpg">a</a>');
  });
});

// An upload takes seconds; the P.S. list may change meanwhile.
describe('linkPostscript', () => {
  const URL = 'https://x/i/a.jpg';

  it('links the words in that P.S. and keeps every other P.S. as it is now', () => {
    const now = ['See the chart.', 'typed during the upload', 'added during the upload'];
    expect(linkPostscript(now, 0, 'See the chart.', 4, 13, URL)).toEqual([
      'See <a href="https://x/i/a.jpg">the chart</a>.',
      'typed during the upload',
      'added during the upload',
    ]);
  });

  it('is null when that P.S. changed during the upload', () => {
    expect(linkPostscript(['See the chart now.'], 0, 'See the chart.', 4, 13, URL)).toBeNull();
  });

  it('is null when that P.S. was removed during the upload', () => {
    expect(linkPostscript(['Another P.S.'], 1, 'See the chart.', 4, 13, URL)).toBeNull();
    expect(linkPostscript(['Another P.S.'], 0, 'See the chart.', 4, 13, URL)).toBeNull();
  });
});
