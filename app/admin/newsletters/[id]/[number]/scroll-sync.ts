'use client';

/**
 * Keeps the editor and the preview scrolled to the same place. The two
 * aren't the same height (the preview adds the masthead, signature and
 * footer), so they're matched by proportion: halfway down one is halfway
 * down the other.
 */

/** One scrolling pane: how far through it is (0–1), and moving it there. */
export interface ScrollSide {
  /** What fires `scroll` when it moves */
  target: EventTarget;
  /** null when it's too short to scroll, so it says nothing about where the other should be */
  get(): number | null;
  /** Move to a proportion; false when it's already there (no scroll event follows) */
  set(fraction: number): boolean;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** An element with its own scroll bar (the preview; the editor in full screen) */
export function elementSide(el: HTMLElement): ScrollSide {
  const range = () => el.scrollHeight - el.clientHeight;
  return {
    target: el,
    get: () => (range() > 0 ? clamp(el.scrollTop / range()) : null),
    set(fraction) {
      if (range() <= 0) return false;
      const top = Math.round(fraction * range());
      if (Math.abs(el.scrollTop - top) < 1) return false;
      el.scrollTop = top;
      return true;
    },
  };
}

/**
 * An element that scrolls with the page (the editor in normal mode): how far
 * the page is scrolled through it, from its top reaching the top of the
 * window to its bottom reaching the bottom.
 */
export function pageSide(el: HTMLElement): ScrollSide {
  const measure = () => {
    const rect = el.getBoundingClientRect();
    return { start: rect.top + window.scrollY, range: rect.height - window.innerHeight };
  };
  return {
    target: window,
    get() {
      const { start, range } = measure();
      return range > 0 ? clamp((window.scrollY - start) / range) : null;
    },
    set(fraction) {
      const { start, range } = measure();
      if (range <= 0) return false;
      const top = Math.round(start + fraction * range);
      if (Math.abs(window.scrollY - top) < 1) return false;
      window.scrollTo(0, top);
      return true;
    },
  };
}

/** Scroll each side when the other scrolls. Returns a function that stops it. */
export function syncScroll(a: ScrollSide, b: ScrollSide): () => void {
  // The side we just moved: its next scroll event is ours, not the user's.
  let moved: ScrollSide | null = null;
  const follow = (from: ScrollSide, to: ScrollSide) => () => {
    if (moved === from) {
      moved = null;
      return;
    }
    const fraction = from.get();
    moved = fraction !== null && to.set(fraction) ? to : null;
  };
  const onA = follow(a, b);
  const onB = follow(b, a);
  a.target.addEventListener('scroll', onA, { passive: true });
  b.target.addEventListener('scroll', onB, { passive: true });
  return () => {
    a.target.removeEventListener('scroll', onA);
    b.target.removeEventListener('scroll', onB);
  };
}
