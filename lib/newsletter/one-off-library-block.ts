import { FIRST_HEADING_RE } from './inject-chrome';
import { LIBRARY_BLOCK_TOKEN, TOKEN_PARAGRAPH_RE } from './library-block';

/**
 * The newsletter library block in a one-off's body.
 *
 * A series issue gets the block automatically, before its first h1/h2
 * (injectEmailChrome()). A one-off has it as an ordinary block in its body
 * instead: a new one-off starts with it, an issue that becomes a one-off gets
 * it where the automatic one would have been, and either way the editor can
 * delete it. That keeps the choice in the issue's content, with no setting
 * to store. An issue that becomes a series issue loses it, since it would
 * otherwise get the automatic block as well.
 */

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
}

/** An issue's body as saved: the editor's JSON and the HTML sent from it. */
export interface IssueBody {
  json: { type: string; content?: TiptapNode[] };
  html: string;
}

/** The editor's node for the block (ContentBlockNode). */
const BLOCK_NODE: TiptapNode = { type: 'contentBlock' };

/** The block as saved HTML; replaceLibraryBlock() turns it into the block. */
const BLOCK_HTML = `<p>${LIBRARY_BLOCK_TOKEN}</p>`;

const BODY_OPEN_RE = /<body\b[^>]*>/i;

/** Where the automatic block goes (FIRST_HEADING_RE): the first h1 or h2. */
const isTopHeading = (node: TiptapNode) =>
  node.type === 'heading' && (node.attrs?.level === 1 || node.attrs?.level === 2);

/** A new one-off's body: the block, then an empty paragraph to write in. */
export const NEW_ONE_OFF_BODY: IssueBody = {
  json: { type: 'doc', content: [BLOCK_NODE, { type: 'paragraph' }] },
  html: BLOCK_HTML,
};

/** The body with the block before its first h1/h2 (or at the start); unchanged if it has one. */
export function withLibraryBlock(body: IssueBody): IssueBody {
  const content = body.json.content ?? [];
  if (content.some(n => n.type === BLOCK_NODE.type)) return body;

  const at = content.findIndex(isTopHeading);
  const json = {
    ...body.json,
    content: at === -1
      ? [BLOCK_NODE, ...content]
      : [...content.slice(0, at), BLOCK_NODE, ...content.slice(at)],
  };

  const heading = FIRST_HEADING_RE.exec(body.html);
  const bodyOpen = BODY_OPEN_RE.exec(body.html);
  const insertAt = heading
    ? heading.index
    : bodyOpen ? bodyOpen.index + bodyOpen[0].length : 0;
  const html = body.html.slice(0, insertAt) + BLOCK_HTML + body.html.slice(insertAt);

  return { json, html };
}

/** The body with every library block removed. */
export function withoutLibraryBlock(body: IssueBody): IssueBody {
  return {
    json: {
      ...body.json,
      content: (body.json.content ?? []).filter(n => n.type !== BLOCK_NODE.type),
    },
    html: body.html.replace(TOKEN_PARAGRAPH_RE, ''),
  };
}
