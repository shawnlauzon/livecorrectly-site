/**
 * A P.S. or newsletter note is saved as text in which linked words are
 * `<a href="…">words</a>` (a relative link, a path on the reader's design
 * page, also carries `data-relative="true"`, as the editor writes it, for
 * resolveRelativeLinks()). The admin edits it in a small rich-text box
 * (LinkedTextBox) that shows those links as linked words; these convert
 * between the saved text and that box's document.
 *
 * Only that exact link shape becomes a link. Everything else, including any
 * other markup, entities and spaces, stays literal text, so converting a saved
 * value to a document and back gives the same value.
 */

export interface LinkedTextMark {
  type: 'link';
  attrs: { href: string; relative: boolean };
}

export interface LinkedTextNode {
  type: 'text';
  text: string;
  marks?: LinkedTextMark[];
}

export interface LinkedTextParagraph {
  type: 'paragraph';
  content?: LinkedTextNode[];
}

export interface LinkedTextDoc {
  type: 'doc';
  content: LinkedTextParagraph[];
}

// One link on one line: its address can't hold a quote (saved as &quot;)
const LINK_RE = /<a href="([^"]*)"( data-relative="true")?>(.*?)<\/a>/g;

const unescapeHref = (href: string) => href.replace(/&quot;/g, '"');
const escapeHref = (href: string) => href.replace(/"/g, '&quot;');

function lineToParagraph(line: string): LinkedTextParagraph {
  const content: LinkedTextNode[] = [];
  let last = 0;
  for (const match of line.matchAll(LINK_RE)) {
    const [whole, href, relative, words] = match;
    const index = match.index ?? 0;
    // A link with no words can't be shown as linked words: keep it as text
    if (!words) continue;
    if (index > last) content.push({ type: 'text', text: line.slice(last, index) });
    content.push({
      type: 'text',
      text: words,
      marks: [{ type: 'link', attrs: { href: unescapeHref(href), relative: Boolean(relative) } }],
    });
    last = index + whole.length;
  }
  if (last < line.length) content.push({ type: 'text', text: line.slice(last) });
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

/**
 * The box's document for a saved value: one paragraph per line. A
 * single-line box (a P.S.) has one paragraph; a note keeps its line breaks,
 * so a blank line (a new paragraph in the note) is an empty paragraph.
 */
export function linkedTextToDoc(value: string, multiline: boolean): LinkedTextDoc {
  const lines = multiline ? value.split('\n') : [value];
  return { type: 'doc', content: lines.map(lineToParagraph) };
}

function linkOf(node: LinkedTextNode): LinkedTextMark | undefined {
  return node.marks?.find((mark) => mark.type === 'link');
}

const sameLink = (a: LinkedTextMark | undefined, b: LinkedTextMark | undefined) =>
  a?.attrs.href === b?.attrs.href && a?.attrs.relative === b?.attrs.relative;

function paragraphToLine(paragraph: LinkedTextParagraph): string {
  let line = '';
  const nodes = paragraph.content ?? [];
  let i = 0;
  while (i < nodes.length) {
    const link = linkOf(nodes[i]);
    // Neighbouring pieces with the same link are one link
    let words = '';
    while (i < nodes.length && sameLink(linkOf(nodes[i]), link)) {
      words += nodes[i].text;
      i++;
    }
    if (!link) {
      line += words;
      continue;
    }
    const relative = link.attrs.relative ? ' data-relative="true"' : '';
    line += `<a href="${escapeHref(link.attrs.href)}"${relative}>${words}</a>`;
  }
  return line;
}

/**
 * The saved value for the box's document: its paragraphs joined by line
 * breaks, or (a single-line box, e.g. after pasting several lines) by spaces.
 */
export function docToLinkedText(doc: LinkedTextDoc, multiline: boolean): string {
  return doc.content.map(paragraphToLine).join(multiline ? '\n' : ' ');
}

/** The words of a saved P.S. or note without its link tags (e.g. for a tooltip). */
export function linkedTextWords(value: string): string {
  return linkedTextToDoc(value, true)
    .content.map((paragraph) => (paragraph.content ?? []).map((node) => node.text).join(''))
    .join('\n');
}
