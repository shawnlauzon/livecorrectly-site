/**
 * Converts pasted Liquid text into the editor's Variable and Conditional nodes.
 *
 * Pure functions over TipTap JSONContent so they can be unit-tested without a
 * live editor. The LiquidClipboard extension (liquid-paste-extension.ts) wires
 * transformPastedContent into ProseMirror's transformPasted hook.
 *
 *   {{ first_name | default: 'there' | capitalize }}  → variableNode
 *   {% if X %} … {% elsif Y %} … {% else %} … {% endif %}
 *     (each tag in its own paragraph)                 → conditionalBlock
 *     (inside a sentence)                             → inlineCondition chips
 */

import type { JSONContent } from '@tiptap/core';
import { ONE_PARAGRAPH_OPEN, ONE_PARAGRAPH_LINES_OPEN, ONE_PARAGRAPH_CLOSE } from '@/lib/newsletter/one-paragraph';

export interface VariableAttrs {
  variableId: string;
  default: string;
  capitalize: boolean;
  lowercase: boolean;
}

const VARIABLE_TAG_RE = /\{\{([^{}]*)\}\}/g;
const VARIABLE_NAME_RE = /^[A-Za-z_][\w.]*$/;
const DEFAULT_FILTER_RE = /^default\s*:\s*(['"])(.*)\1$/;

/**
 * Parse the inside of a `{{ … }}` tag into Variable node attributes.
 * Returns null when the tag can't be represented by a Variable node (empty, or
 * uses a filter other than `default` / `capitalize` / `downcase`, or combines
 * `capitalize` with `downcase`), so it stays as text
 * rather than silently losing part of the expression.
 */
export function parseVariableTag(inner: string): VariableAttrs | null {
  const [name, ...filters] = inner.split('|').map(s => s.trim());
  if (!VARIABLE_NAME_RE.test(name)) return null;

  const attrs: VariableAttrs = { variableId: name, default: '', capitalize: false, lowercase: false };
  for (const filter of filters) {
    const defaultMatch = filter.match(DEFAULT_FILTER_RE);
    if (defaultMatch) {
      attrs.default = defaultMatch[2];
    } else if (filter === 'capitalize') {
      attrs.capitalize = true;
    } else if (filter === 'downcase') {
      attrs.lowercase = true;
    } else {
      return null;
    }
  }
  // The node (and the broadcast pipeline) supports one case filter at a time.
  if (attrs.capitalize && attrs.lowercase) return null;
  return attrs;
}

/** Split a JSON text node around `{{ … }}` tags, inserting variableNodes. Marks stay on the text pieces. */
export function convertVariablesInText(node: JSONContent): JSONContent[] {
  const text = node.text ?? '';
  const out: JSONContent[] = [];
  let last = 0;

  const pushText = (s: string) => {
    if (s) out.push({ ...node, text: s });
  };

  // Formatting like bold carries onto the variable (it renders around the
  // value in the email). `code` is dropped: claude.ai and similar sources wrap
  // template tags in inline code purely for display.
  const variableMarks = node.marks?.filter(m => m.type !== 'code');

  for (const match of text.matchAll(VARIABLE_TAG_RE)) {
    const attrs = parseVariableTag(match[1]);
    if (!attrs) continue;
    pushText(text.slice(last, match.index));
    out.push({
      type: 'variableNode',
      attrs: { ...attrs },
      ...(variableMarks?.length ? { marks: variableMarks } : {}),
    });
    last = match.index + match[0].length;
  }

  if (last === 0) return [node];
  pushText(text.slice(last));
  return out;
}

const INLINE_TAG_RE = /\{%-?\s*(if|elsif|else|endif)\b\s*(.*?)\s*-?%\}/g;

/**
 * Split a JSON text node around `{% if / elsif / else / endif %}` tags,
 * inserting inlineCondition chips. Marks stay on the text pieces; a chip
 * carries none (it writes only its tag).
 */
export function convertInlineTagsInText(node: JSONContent): JSONContent[] {
  const text = node.text ?? '';
  const out: JSONContent[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_TAG_RE)) {
    const tagType = match[1];
    const condition = tagType === 'if' || tagType === 'elsif' ? match[2] : '';
    if ((tagType === 'if' || tagType === 'elsif') && !condition) continue;
    if (match.index > last) out.push({ ...node, text: text.slice(last, match.index) });
    out.push({ type: 'inlineCondition', attrs: { tagType, condition } });
    last = match.index + match[0].length;
  }
  if (last === 0) return [node];
  if (last < text.length) out.push({ ...node, text: text.slice(last) });
  return out;
}

/** Both inline conversions for one text node: if-then chips, then variables in the text left. */
function convertInlineLiquidInText(node: JSONContent): JSONContent[] {
  return convertInlineTagsInText(node).flatMap(n => (n.type === 'text' ? convertVariablesInText(n) : [n]));
}

/**
 * A stored document with any `{% %}` / `{{ }}` text left in it (e.g. a
 * sentence whose halves change) turned into chips, for loading into the editor.
 * Saving writes the same Liquid back, so the reader sees no change.
 */
export function convertInlineLiquidInDoc(doc: JSONContent): JSONContent {
  return { ...doc, content: convertVariablesDeep(doc.content ?? []) };
}

/**
 * Recursively convert variables and inline if-then tags in every text node in
 * `nodes`. Text nodes can appear at the top level when the pasted HTML has no
 * block wrapper (e.g. copying part of a line from claude.ai).
 */
function convertVariablesDeep(nodes: JSONContent[]): JSONContent[] {
  return nodes.flatMap(node => {
    if (node.type === 'text') return convertInlineLiquidInText(node);
    if (!node.content) return [node];
    return [{ ...node, content: convertVariablesDeep(node.content) }];
  });
}

type TagKind = 'if' | 'elsif' | 'else' | 'endif';

const CONDITIONAL_TAG_RE = /^\{%-?\s*(if|elsif|else|endif)\b\s*(.*?)\s*-?%\}$/;

/** If `block` is a paragraph containing only a conditional tag, return it. */
function conditionalTagOf(block: JSONContent): { kind: TagKind; condition: string } | null {
  if (block.type !== 'paragraph' || !block.content?.length) return null;
  if (!block.content.every(c => c.type === 'text')) return null;

  const text = block.content.map(c => c.text ?? '').join('').trim();
  const match = text.match(CONDITIONAL_TAG_RE);
  if (!match) return null;

  const kind = match[1] as TagKind;
  const condition = match[2];
  // if/elsif need a condition; else/endif must not have one.
  const needsCondition = kind === 'if' || kind === 'elsif';
  if (needsCondition !== (condition.length > 0)) return null;
  return { kind, condition };
}

interface Branch {
  branchType: 'if' | 'elsif' | 'else';
  condition: string;
  content: JSONContent[];
}

interface Frame {
  /** Original blocks (tags included) — restored verbatim if the block is never closed. */
  raw: JSONContent[];
  branches: Branch[];
}

/**
 * Group top-level `{% if %}` … `{% endif %}` paragraph runs into conditionalBlocks.
 * Unbalanced tags are left as plain paragraphs.
 */
function convertConditionals(blocks: JSONContent[]): { content: JSONContent[]; built: boolean } {
  const root: JSONContent[] = [];
  const stack: Frame[] = [];
  let built = false;

  const append = (node: JSONContent) => {
    const frame = stack.at(-1);
    if (!frame) {
      root.push(node);
      return;
    }
    frame.raw.push(node);
    frame.branches.at(-1)!.content.push(node);
  };

  for (const block of blocks) {
    const tag = conditionalTagOf(block);
    const frame = stack.at(-1);
    const lastBranch = frame?.branches.at(-1);

    if (tag?.kind === 'if') {
      stack.push({ raw: [block], branches: [{ branchType: 'if', condition: tag.condition, content: [] }] });
    } else if ((tag?.kind === 'elsif' || tag?.kind === 'else') && frame && lastBranch?.branchType !== 'else') {
      frame.raw.push(block);
      frame.branches.push({ branchType: tag.kind, condition: tag.condition, content: [] });
    } else if (tag?.kind === 'endif' && frame) {
      stack.pop();
      built = true;
      append({
        type: 'conditionalBlock',
        content: frame.branches.map(b => ({
          type: 'conditionalBranch',
          attrs: { branchType: b.branchType, condition: b.condition },
          content: b.content.length ? b.content : [{ type: 'paragraph' }],
        })),
      });
    } else {
      append(block);
    }
  }

  // Unclosed blocks: restore their original blocks into the enclosing level.
  while (stack.length) {
    const frame = stack.pop()!;
    for (const node of frame.raw) append(node);
  }

  return { content: root, built };
}

/**
 * Transform a pasted slice's top-level blocks: build conditional blocks first,
 * then convert variables everywhere (including inside branches).
 * `structureChanged` tells the caller the slice's open depths are no longer valid.
 */
const blockText = (block: JSONContent) =>
  block.type === 'paragraph' ? (block.content ?? []).map(n => n.text ?? '').join('').trim() : null;

/**
 * Paragraphs between `[[one-paragraph]]` (or `[[one-paragraph lines]]`) and
 * `[[/one-paragraph]]` lines (the markers the block saves as, which survive any
 * copy) become a One paragraph block. An unclosed marker stays as text.
 */
function groupOneParagraphs(blocks: JSONContent[]): { content: JSONContent[]; built: boolean } {
  const out: JSONContent[] = [];
  let built = false;
  for (let i = 0; i < blocks.length; i++) {
    const opener = blockText(blocks[i]);
    if (opener === ONE_PARAGRAPH_OPEN || opener === ONE_PARAGRAPH_LINES_OPEN) {
      const end = blocks.findIndex((b, j) => j > i && blockText(b) === ONE_PARAGRAPH_CLOSE);
      if (end > i + 1) {
        out.push({
          type: 'oneParagraph',
          ...(opener === ONE_PARAGRAPH_LINES_OPEN ? { attrs: { joinWith: 'line' } } : {}),
          content: blocks.slice(i + 1, end),
        });
        built = true;
        i = end;
        continue;
      }
    }
    out.push(blocks[i]);
  }
  return { content: out, built };
}

/** Whether a node's children are blocks (a container), not inline text. */
const holdsBlocks = (node: JSONContent) =>
  !!node.content?.length && node.content.every(child => child.type !== 'text' && !INLINE_TYPES.has(child.type ?? ''));
const INLINE_TYPES = new Set(['variableNode', 'inlineCondition', 'hardBreak', 'image']);

/**
 * At this level and inside every container below it (a section, a list item,
 * a One paragraph block…): marker lines become One paragraph blocks and tag
 * paragraphs become if-then boxes. Inner levels first, so a box can hold the
 * blocks built inside it.
 */
function convertBlocksDeep(blocks: JSONContent[]): { content: JSONContent[]; built: boolean } {
  const grouped = groupOneParagraphs(blocks);
  let built = grouped.built;
  const inner = grouped.content.map(block => {
    if (!holdsBlocks(block)) return block;
    const converted = convertBlocksDeep(block.content!);
    built ||= converted.built;
    return { ...block, content: converted.content };
  });
  const level = convertConditionals(inner);
  return { content: level.content, built: built || level.built };
}

export function transformPastedContent(blocks: JSONContent[]): { content: JSONContent[]; structureChanged: boolean } {
  const { content, built } = convertBlocksDeep(blocks);
  return {
    content: convertVariablesDeep(content),
    structureChanged: built,
  };
}
