/**
 * Links in a P.S. A P.S. is a text box holding inline HTML, so linking the
 * selected words means wrapping them in an <a> tag (used for lightbox links:
 * see lib/newsletter/image-link.ts).
 */

/** `value` with `value[start, end)` wrapped in a link to `href`; null when nothing is selected. */
export function wrapSelectionInLink(value: string, start: number, end: number, href: string): string | null {
  if (start === end) return null;
  const safeHref = href.replace(/"/g, '&quot;');
  return `${value.slice(0, start)}<a href="${safeHref}">${value.slice(start, end)}</a>${value.slice(end)}`;
}

/**
 * The postscripts with the words `[start, end)` of P.S. `index` linked to
 * `href`. `original` is that P.S. when the upload started: if it no longer
 * matches (edited or removed meanwhile) the positions can't be trusted, so
 * this returns null. Every other P.S. is kept as it is now.
 */
export function linkPostscript(
  postscripts: string[],
  index: number,
  original: string,
  start: number,
  end: number,
  href: string,
): string[] | null {
  if (postscripts[index] !== original) return null;
  const linked = wrapSelectionInLink(original, start, end, href);
  if (linked === null) return null;
  return postscripts.map((ps, i) => (i === index ? linked : ps));
}
