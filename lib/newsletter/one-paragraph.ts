/**
 * "One paragraph" block: words that change partway through a paragraph,
 * written in the editor as ordinary paragraphs and if-then boxes (one
 * sentence per branch) and read as a single paragraph. The editor saves the
 * block between these markers; joinOneParagraphs() then turns what's between
 * them into one paragraph with the Liquid tags inside it, before the HTML is
 * saved or previewed. Every send path already renders `{% if %}` inside a
 * paragraph, so nothing downstream needs to know about the block.
 */
export const ONE_PARAGRAPH_OPEN = '[[one-paragraph]]';
/** Opens a block joined with line breaks (one line per paragraph, e.g. a list of facts) */
export const ONE_PARAGRAPH_LINES_OPEN = '[[one-paragraph lines]]';
export const ONE_PARAGRAPH_CLOSE = '[[/one-paragraph]]';

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A marker, with the <span> the editor wraps it in (when present) */
const marker = (token: string) => `(?:<span\\b[^>]*>)?\\s*${escapeRe(token)}\\s*(?:<\\/span\\s*>)?`;
const BLOCK_RE = new RegExp(
  `(?:(${marker(ONE_PARAGRAPH_LINES_OPEN)})|${marker(ONE_PARAGRAPH_OPEN)})([\\s\\S]*?)${marker(ONE_PARAGRAPH_CLOSE)}`, 'g');
const P_OPEN_RE = /<p\b[^>]*>/gi;
const P_CLOSE_RE = /<\/p\s*>/gi;

const HEADING_RE = /(<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]\s*>)/i;

/** One run of paragraphs (no headings) joined into one paragraph; '' when it holds no text or tags. */
function joinRun(run: string, lines: boolean): string {
  const openTag = run.match(P_OPEN_RE)?.[0] ?? '<p>';
  const inner = run
    .replace(P_OPEN_RE, ' ')
    .replace(P_CLOSE_RE, lines ? '<br> ' : ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/<br>$/, '');
  return inner ? `${openTag}${inner}</p>` : '';
}

/**
 * Join each block's paragraphs into one, keeping the first paragraph's tag
 * (its email styling). Paragraph breaks become a space, so the pieces read
 * as sentences (HTML collapses the doubled spaces an empty branch leaves).
 * Joined with line breaks, each paragraph ends in a <br> instead, so a line
 * an if-then hides takes its break with it and leaves no blank line.
 * A heading in the block stays a heading (it can't sit in a paragraph); the
 * paragraphs on each side of it join separately.
 */
export function joinOneParagraphs(html: string): string {
  return html.replace(BLOCK_RE, (_match, linesOpen: string | undefined, content: string) =>
    content
      .split(HEADING_RE)
      .map(part => (HEADING_RE.test(part) ? part.trim() : joinRun(part, !!linesOpen)))
      .join(''));
}
