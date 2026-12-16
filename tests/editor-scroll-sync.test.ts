// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import {
  anchorPairs,
  blocks,
  elementSide,
  mapPosition,
  pageSide,
  syncScroll,
} from '@/app/admin/newsletters/[id]/[number]/scroll-sync';

afterEach(() => {
  document.body.innerHTML = '';
});

const html = (markup: string) => {
  const el = document.createElement('div');
  el.innerHTML = markup;
  return el;
};
// happy-dom does no layout: each block's y is its order × 100
const byOrder = (root: HTMLElement) => {
  const all = Array.from(root.querySelectorAll('*'));
  return (el: Element) => all.indexOf(el) * 100;
};

describe('blocks that can be found on both sides', () => {
  it('are paragraphs and headings by their text, and images by their address', () => {
    const root = html('<h2>A heading that is long</h2><p>It’s coming up to the   end of the year</p><img src="https://x/a.jpg">');
    expect(blocks(root, byOrder(root)).map(b => b.key)).toEqual([
      'A heading that is long',
      'It’s coming up to the end of the year',
      'img:https://x/a.jpg',
    ]);
  });

  it('leave out text that reads differently in the preview ({{ }}, {% %}) and short lines', () => {
    const root = html('<p>Hey {{ first_name }},</p><p>{% if x %}</p><p>Thanks,</p><p>A sentence long enough</p>');
    expect(blocks(root, byOrder(root)).map(b => b.key)).toEqual(['A sentence long enough']);
  });

  it('leave out text that appears twice, which could pair with the wrong one', () => {
    const root = html('<p>Repeated line of text</p><p>Repeated line of text</p><p>Only once in here</p>');
    expect(blocks(root, byOrder(root)).map(b => b.key)).toEqual(['Only once in here']);
  });

  it('count a list item once, by its paragraph when it has one', () => {
    const root = html('<ul><li><p>First item in the list</p></li><li>Second item, bare text</li></ul>');
    expect(blocks(root, byOrder(root)).map(b => b.key)).toEqual(['First item in the list', 'Second item, bare text']);
  });
});

describe('pairing the blocks', () => {
  it('pairs the same block on each side, in order', () => {
    const editor = [{ key: 'a', y: 10 }, { key: 'b', y: 50 }, { key: 'only-editor', y: 70 }, { key: 'c', y: 90 }];
    const preview = [{ key: 'masthead', y: 0 }, { key: 'a', y: 100 }, { key: 'b', y: 300 }, { key: 'c', y: 500 }];
    expect(anchorPairs(editor, preview)).toEqual([[10, 100], [50, 300], [90, 500]]);
  });

  it('skips a block that would pair out of order', () => {
    const editor = [{ key: 'a', y: 10 }, { key: 'b', y: 50 }];
    const preview = [{ key: 'b', y: 100 }, { key: 'a', y: 300 }];
    expect(anchorPairs(editor, preview)).toEqual([[10, 300]]);
  });
});

describe('mapping a scroll position', () => {
  const pairs: [number, number][] = [[100, 300], [500, 1100]];

  it('puts a paired block at the same place', () => {
    expect(mapPosition(100, pairs, 1000, 2000)).toBe(300);
    expect(mapPosition(500, pairs, 1000, 2000)).toBe(1100);
  });

  it('interpolates between paired blocks', () => {
    expect(mapPosition(300, pairs, 1000, 2000)).toBe(700);
  });

  it('keeps the top at the top, even with a block right at the top of one side', () => {
    expect(mapPosition(0, [[0, 100], [500, 1100]], 1000, 2000)).toBe(0);
  });

  it('interpolates from the top and to the end', () => {
    expect(mapPosition(50, pairs, 1000, 2000)).toBe(150);
    expect(mapPosition(750, pairs, 1000, 2000)).toBe(1550);
  });

  it('with nothing paired, goes by proportion', () => {
    expect(mapPosition(250, [], 1000, 2000)).toBe(500);
  });
});

/** An element with a size and a working scrollTop, its blocks laid out by order */
function scroller(markup: string, scrollHeight: number, clientHeight: number) {
  const el = html(markup);
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
  document.body.appendChild(el);
  return el;
}
const scrollTo = (el: HTMLElement, top: number) => {
  el.scrollTop = top;
  el.dispatchEvent(new Event('scroll'));
};

describe('scroll sync between the editor and the preview', () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  // editor: blocks at 0, 100, 200; preview: masthead at 0, then the same blocks at 100, 200, 300
  const editorMarkup = '<p>First paragraph of text</p><p>Second paragraph of text</p><p>Third paragraph of text</p>';
  const previewMarkup = '<p>Permission Slip masthead</p>' + editorMarkup;
  const sides = () => {
    const editor = scroller(editorMarkup, 1100, 100);
    const preview = scroller(previewMarkup, 1200, 100);
    return {
      editor, preview,
      a: elementSide(editor, byOrder(editor)),
      b: elementSide(preview, byOrder(preview)),
    };
  };

  it('brings the same paragraph to the top of the other pane', () => {
    const { editor, preview, a, b } = sides();
    stop = syncScroll(a, b);
    scrollTo(editor, 100); // second paragraph at the top
    expect(preview.scrollTop).toBe(200);
  });

  it('works in both directions', () => {
    const { editor, preview, a, b } = sides();
    stop = syncScroll(a, b);
    scrollTo(preview, 300);
    expect(editor.scrollTop).toBe(200);
  });

  it('does not bounce back: the scroll it causes is not synced again', () => {
    const { editor, preview, a, b } = sides();
    stop = syncScroll(a, b);
    scrollTo(editor, 100);
    editor.scrollTop = 123; // if the preview's scroll were synced back, this would change
    preview.dispatchEvent(new Event('scroll'));
    expect(editor.scrollTop).toBe(123);
    scrollTo(preview, 300); // the next real scroll syncs again
    expect(editor.scrollTop).toBe(200);
  });

  it('a pane already in place does not swallow the next real scroll', () => {
    const { editor, preview, a, b } = sides();
    preview.scrollTop = 0;
    stop = syncScroll(a, b);
    scrollTo(editor, 0); // preview stays at 0: nothing moves, no event follows
    scrollTo(preview, 300);
    expect(editor.scrollTop).toBe(200);
  });

  it('stops when turned off', () => {
    const { editor, preview, a, b } = sides();
    syncScroll(a, b)();
    scrollTo(editor, 100);
    expect(preview.scrollTop).toBe(0);
  });

  it('a pane too short to scroll leaves the other where it is', () => {
    const editor = scroller(editorMarkup, 100, 100);
    const preview = scroller(previewMarkup, 1200, 100);
    preview.scrollTop = 700;
    stop = syncScroll(elementSide(editor, byOrder(editor)), elementSide(preview, byOrder(preview)));
    scrollTo(editor, 0);
    expect(preview.scrollTop).toBe(700);
  });
});

describe('the editor scrolling with the page (normal mode)', () => {
  // The column starts 300px down the page and is 2000px tall; the window is 1000px
  const column = () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    el.getBoundingClientRect = () => ({ top: 300 - window.scrollY, height: 2000 } as DOMRect);
    return el;
  };

  it('measures how far down the column the top of the window is', () => {
    window.scrollTo(0, 800);
    expect(pageSide(column()).position()).toBe(500);
  });

  it('counts the space above the column as its top', () => {
    window.scrollTo(0, 100);
    expect(pageSide(column()).position()).toBe(0);
  });

  it('scrolls the page to bring a point of the column to the top', () => {
    window.scrollTo(0, 0);
    expect(pageSide(column()).scrollTo(400)).toBe(true);
    expect(window.scrollY).toBe(700);
  });
});
