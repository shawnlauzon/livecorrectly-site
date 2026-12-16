'use client';

/**
 * Keeps the editor and the preview scrolled to the same place. They space
 * things differently (the preview adds the masthead, image padding, its own
 * line wrapping), so they're lined up by content: each paragraph, heading
 * and image found on both sides is a fixed point, and positions between
 * them are interpolated. Whatever block is at the top of one pane is at the
 * top of the other.
 */

/** A block found by its content, and how far down its pane it is (px) */
export interface Block {
  key: string;
  y: number;
}

/** Shorter text ("Thanks,") is too likely to repeat to be worth pairing */
const MIN_TEXT_LENGTH = 12;
const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * The blocks in a pane that can be found on the other side: paragraphs,
 * headings and list items by their text, images by their address. Text with
 * Liquid ({{ }}, {% %}) reads differently in the preview, and text that
 * appears twice could pair with the wrong one, so both are left out.
 */
export function blocks(root: HTMLElement, offsetOf: (el: Element) => number): Block[] {
  const found: { key: string; el: Element }[] = [];
  const counts = new Map<string, number>();
  for (const el of Array.from(root.querySelectorAll(`p, ${HEADINGS}, li, img`))) {
    let key: string;
    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src');
      if (!src) continue;
      key = `img:${src}`;
    } else {
      // A list item that holds a paragraph is counted by that paragraph
      if (el.tagName === 'LI' && el.querySelector(`p, ${HEADINGS}`)) continue;
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text.length < MIN_TEXT_LENGTH || /\{\{|\{%/.test(text)) continue;
      key = text;
    }
    found.push({ key, el });
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return found
    .filter(({ key }) => counts.get(key) === 1)
    .map(({ key, el }) => ({ key, y: offsetOf(el) }));
}

/** Pair the same blocks on each side as [y here, y there], keeping their order. */
export function anchorPairs(from: Block[], to: Block[]): [number, number][] {
  const there = new Map(to.map((block, index) => [block.key, { y: block.y, index }]));
  const pairs: [number, number][] = [];
  let lastIndex = -1;
  for (const block of from) {
    const match = there.get(block.key);
    if (!match || match.index <= lastIndex) continue;
    pairs.push([block.y, match.y]);
    lastIndex = match.index;
  }
  return pairs;
}

/**
 * Where `position` on one side falls on the other: between the paired blocks
 * around it, in proportion; from the top to the first pair, and from the
 * last pair to the end (`fromEnd`/`toEnd`, each side's full height).
 */
export function mapPosition(position: number, pairs: [number, number][], fromEnd: number, toEnd: number): number {
  const points: [number, number][] = [[0, 0]];
  for (const pair of [...pairs, [fromEnd, toEnd] as [number, number]]) {
    const last = points[points.length - 1];
    // Keep the top at the top (a block right at the editor's top would
    // otherwise scroll the preview past its masthead)
    if (pair[0] > last[0] && pair[1] >= last[1]) points.push(pair);
  }
  for (let i = 1; i < points.length; i++) {
    const [a0, b0] = points[i - 1];
    const [a1, b1] = points[i];
    if (position <= a1) return b0 + ((position - a0) / (a1 - a0)) * (b1 - b0);
  }
  return toEnd;
}

/** One scrolling pane */
export interface ScrollSide {
  /** What fires `scroll` when it moves */
  target: EventTarget;
  /** How far down its content the top of the view is (px); null when it can't scroll */
  position(): number | null;
  /** Bring this point of the content to the top; false when it's already there (no scroll event follows) */
  scrollTo(position: number): boolean;
  /** Its content's full height */
  height(): number;
  blocks(): Block[];
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** An element with its own scroll bar (the preview; the editor in full screen) */
export function elementSide(
  el: HTMLElement,
  offsetOf: (block: Element) => number = (block) =>
    block.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop,
): ScrollSide {
  const range = () => el.scrollHeight - el.clientHeight;
  return {
    target: el,
    position: () => (range() > 0 ? el.scrollTop : null),
    scrollTo(position) {
      if (range() <= 0) return false;
      const top = Math.round(clamp(position, range()));
      if (Math.abs(el.scrollTop - top) < 1) return false;
      el.scrollTop = top;
      return true;
    },
    height: () => el.scrollHeight,
    blocks: () => blocks(el, offsetOf),
  };
}

/** An element that scrolls with the page (the editor in normal mode) */
export function pageSide(
  el: HTMLElement,
  offsetOf: (block: Element) => number = (block) =>
    block.getBoundingClientRect().top - el.getBoundingClientRect().top,
): ScrollSide {
  const measure = () => {
    const rect = el.getBoundingClientRect();
    return { start: rect.top + window.scrollY, height: rect.height, range: rect.height - window.innerHeight };
  };
  return {
    target: window,
    position() {
      const { start, height, range } = measure();
      return range > 0 ? clamp(window.scrollY - start, height) : null;
    },
    scrollTo(position) {
      const { start, range } = measure();
      if (range <= 0) return false;
      const top = Math.round(start + clamp(position, range));
      if (Math.abs(window.scrollY - top) < 1) return false;
      window.scrollTo(0, top);
      return true;
    },
    height: () => measure().height,
    blocks: () => blocks(el, offsetOf),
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
    const position = from.position();
    if (position === null) {
      moved = null;
      return;
    }
    // Measured on every scroll: the preview re-renders and images load as you type
    const target = mapPosition(position, anchorPairs(from.blocks(), to.blocks()), from.height(), to.height());
    moved = to.scrollTo(target) ? to : null;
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
