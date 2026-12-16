// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { elementSide, pageSide, syncScroll } from '@/app/admin/newsletters/[id]/[number]/scroll-sync';

/** happy-dom does no layout: give an element a size and a working scrollTop */
function scroller(scrollHeight: number, clientHeight: number) {
  const el = document.createElement('div');
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
  document.body.appendChild(el);
  return el;
}
const scrollTo = (el: HTMLElement, top: number) => {
  el.scrollTop = top;
  el.dispatchEvent(new Event('scroll'));
};

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  document.body.innerHTML = '';
});

describe('scroll sync between the editor and the preview', () => {
  it('scrolls the other pane to the same proportion', () => {
    const editor = scroller(1100, 100); // range 1000
    const preview = scroller(2100, 100); // range 2000
    stop = syncScroll(elementSide(editor), elementSide(preview));
    scrollTo(editor, 500);
    expect(preview.scrollTop).toBe(1000);
  });

  it('works in both directions', () => {
    const editor = scroller(1100, 100);
    const preview = scroller(2100, 100);
    stop = syncScroll(elementSide(editor), elementSide(preview));
    scrollTo(preview, 2000);
    expect(editor.scrollTop).toBe(1000);
  });

  it('does not bounce back: the scroll it causes is not synced again', () => {
    const editor = scroller(1100, 100);
    const preview = scroller(2100, 100);
    stop = syncScroll(elementSide(editor), elementSide(preview));
    scrollTo(editor, 500);
    // the browser reports the preview's programmatic scroll as a scroll event
    editor.scrollTop = 123; // if it were synced back, this would be overwritten
    preview.dispatchEvent(new Event('scroll'));
    expect(editor.scrollTop).toBe(123);
    // and the next real scroll of the preview syncs again
    scrollTo(preview, 0);
    expect(editor.scrollTop).toBe(0);
  });

  it('a pane already in place does not swallow the next real scroll', () => {
    const editor = scroller(1100, 100);
    const preview = scroller(2100, 100);
    stop = syncScroll(elementSide(editor), elementSide(preview));
    scrollTo(editor, 0); // preview already at 0: nothing moves, no event follows
    scrollTo(preview, 1000);
    expect(editor.scrollTop).toBe(500);
  });

  it('stops when turned off', () => {
    const editor = scroller(1100, 100);
    const preview = scroller(2100, 100);
    syncScroll(elementSide(editor), elementSide(preview))();
    scrollTo(editor, 500);
    expect(preview.scrollTop).toBe(0);
  });

  it('a pane too short to scroll leaves the other where it is', () => {
    const editor = scroller(100, 100);
    const preview = scroller(2100, 100);
    preview.scrollTop = 700;
    stop = syncScroll(elementSide(editor), elementSide(preview));
    scrollTo(editor, 0);
    expect(preview.scrollTop).toBe(700);
  });
});

describe('the editor scrolling with the page (normal mode)', () => {
  let column: HTMLElement;
  beforeEach(() => {
    column = document.createElement('div');
    document.body.appendChild(column);
    // The column starts 300px down the page and is 2000px tall; the window is 1000px
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    column.getBoundingClientRect = () => ({ top: 300 - window.scrollY, height: 2000 } as DOMRect);
  });

  it('measures how far through the column the page is scrolled', () => {
    window.scrollTo(0, 300 + 500); // column range is 2000 - 1000
    expect(pageSide(column).get()).toBeCloseTo(0.5);
  });

  it('counts the space above the column as the start', () => {
    window.scrollTo(0, 100);
    expect(pageSide(column).get()).toBe(0);
  });

  it('scrolls the page to a point in the column', () => {
    window.scrollTo(0, 0);
    pageSide(column).set(1);
    expect(window.scrollY).toBe(1300);
  });
});
