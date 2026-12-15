/**
 * "Just for you" boxes: every conditional section that depends on the
 * reader's design is shown in a soft teal box labeled with what it matched,
 * e.g. "Just for you (Initiator)" or, for an else, "Just for you (Evaluator)".
 *
 * Only whole sections (branches holding block elements) are boxed; a few
 * words that change inside a sentence are left alone. Engagement
 * (`newsletter_7.opened`) and rendering-mode branches aren't about the
 * reader's design, so they're never boxed.
 */

import { ANY_VALUES, DEFINITION_FIELD, DEFINITION_OPERATORS, parseCondition, parseDuration } from './condition-syntax';
import { EMAIL_FIELDS } from './email-fields';
import { EMAIL_COLORS } from '@/lib/email/colors';

export const JUST_FOR_YOU = 'Just for you';

/**
 * Markers the editor's "Just for you" block saves around its content (no
 * condition: the box is the same for everyone, only variables inside vary).
 * boxJustForYouBlocks() turns each marked span of content into the box.
 */
export const JUST_FOR_YOU_OPEN = '[[just-for-you]]';
export const JUST_FOR_YOU_CLOSE = '[[/just-for-you]]';

/** What one branch matches, in terms the else branch can be derived from. */
interface BranchMatch {
  /** Field the branch tests; for Definition, also the function it tests */
  key: string;
  label: string;
  /** Label for the opposite of this branch */
  negation: string;
  /** Values matched, when the field has a known, exclusive set of values */
  values: string[] | null;
}

/** "Builder (any)" → "Builder" */
const display = (value: string) => value.replace(/\s*\(any\)$/, '');

/** A value as the plain values it stands for ("Builder (any)" → both Builders). */
function expand(value: string): string[] {
  return ANY_VALUES[value]?.members ?? [value];
}

/** Every plain value an exclusive field can have, or null when unknown. */
function universe(field: string): string[] | null {
  const values = EMAIL_FIELDS.find(f => f.key === field)?.values;
  return values ? [...new Set(values.flatMap(expand))] : null;
}

/** "has defined" → "Defined" */
const statusName = (op: string) => {
  const status = op.replace(/^has /, '');
  return status[0].toUpperCase() + status.slice(1);
};

/**
 * "Within 6 months of your milestone" / "More than 6 months from your
 * milestone", for a duration condition's value ("6 months").
 */
function durationLabel(value: string, side: 'within' | 'beyond'): string {
  const duration = parseDuration(value);
  if (!duration) return '';
  const { amount, unit } = duration;
  const span = `${amount} ${amount === 1 ? unit.replace(/s$/, '') : unit}`;
  return side === 'within' ? `Within ${span} of your milestone` : `More than ${span} from your milestone`;
}

function matchBranch(condition: string): BranchMatch | null {
  const parsed = parseCondition(condition);
  if (parsed?.type !== 'chart') return null;
  const { field, op, value } = parsed;

  if (field === DEFINITION_FIELD) {
    const label = `${statusName(op)} ${value}`;
    return { key: `${field}:${value}`, label, negation: `Not ${label}`, values: [op] };
  }

  const name = display(value);
  const all = universe(field);
  if (op === '==') return { key: field, label: name, negation: `Not ${name}`, values: all && expand(value) };
  if (op === '!=') {
    const excluded = expand(value);
    return { key: field, label: `Not ${name}`, negation: name, values: all && all.filter(v => !excluded.includes(v)) };
  }
  if (op === '<' || op === '>') {
    const within = durationLabel(value, 'within');
    const beyond = durationLabel(value, 'beyond');
    return op === '<'
      ? { key: field, label: within, negation: beyond, values: null }
      : { key: field, label: beyond, negation: within, values: null };
  }
  if (op === 'contains') return { key: field, label: name, negation: `Not ${name}`, values: null };
  if (op === 'not contains') return { key: field, label: `Not ${name}`, negation: name, values: null };
  return null;
}

/** Replace a full set of compound members with the compound's name. */
function collapse(field: string, values: string[]): string[] {
  let result = [...values];
  for (const [label, def] of Object.entries(ANY_VALUES)) {
    if (def.field !== field || !def.members.every(m => result.includes(m))) continue;
    const at = result.indexOf(def.members[0]);
    result = result.filter(v => !def.members.includes(v));
    result.splice(at, 0, label);
  }
  return result.map(display);
}

/** Label for an else branch, derived from the branches above it. */
function elseLabel(matches: BranchMatch[]): string {
  const key = matches[0].key;
  if (matches.some(m => m.key !== key)) return '';

  if (key.startsWith(`${DEFINITION_FIELD}:`)) {
    const fn = key.slice(DEFINITION_FIELD.length + 1);
    const covered = matches.flatMap(m => m.values ?? []);
    const left = DEFINITION_OPERATORS.filter(op => !covered.includes(op));
    // An open center is also undefined, so "Undefined" alone covers both.
    const shown = left.includes('has undefined') ? left.filter(op => op !== 'has open') : left;
    return shown.length ? `${shown.map(statusName).join(' or ')} ${fn}` : '';
  }

  const all = universe(key);
  if (!all || matches.some(m => !m.values)) return matches.length === 1 ? matches[0].negation : '';

  const covered = new Set(matches.flatMap(m => m.values!));
  const left = collapse(key, all.filter(v => !covered.has(v)));
  if (left.length === 0) return '';
  if (left.length <= 2) return left.join(' or ');
  const coveredNames = collapse(key, all.filter(v => covered.has(v)));
  return coveredNames.length <= 2 ? `Not ${coveredNames.join(' or ')}` : '';
}

/**
 * Label for each branch of one conditional, in order (`null` = the else).
 * A label of null means the branch isn't boxed; '' means it's boxed without
 * naming what it matched.
 */
export function branchLabels(conditions: (string | null)[]): (string | null)[] {
  const matches = conditions.map(c => (c === null ? null : matchBranch(c)));
  return conditions.map((condition, i) => {
    if (condition !== null) return matches[i]?.label ?? null;
    const above = matches.slice(0, i);
    if (above.length === 0 || above.some(m => m === null)) return null;
    return elseLabel(above as BranchMatch[]);
  });
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function box(content: string, label: string, mode: 'web' | 'email'): string {
  const title = escapeHtml(label ? `${JUST_FOR_YOU} (${label})` : JUST_FOR_YOU);
  if (mode === 'web') {
    return `<div class="just-for-you"><p class="just-for-you-label">${title}</p>${content}</div>`;
  }
  // A table, not a div: Outlook ignores a div's background and padding.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="just-for-you" style="margin:16px 0">`
    + `<tr><td style="background-color:${EMAIL_COLORS.actionSoft};border-radius:8px;padding:8px 20px">`
    + `<p style="margin:0;padding-top:8px;font-size:0.8em;font-weight:bold;color:${EMAIL_COLORS.action}">${title}</p>`
    + `${content}</td></tr></table>`;
}

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A marker, with the <span> the editor wraps it in (when present) */
const marker = (token: string) => `(?:<span\\b[^>]*>)?\\s*${escapeRe(token)}\\s*(?:<\\/span\\s*>)?`;
const MARKED_BLOCK_RE = new RegExp(`${marker(JUST_FOR_YOU_OPEN)}([\\s\\S]*?)${marker(JUST_FOR_YOU_CLOSE)}`, 'g');

/** Box each "Just for you" block (content between the markers), labeled just "Just for you". */
export function boxJustForYouBlocks(html: string, mode: 'web' | 'email'): string {
  return html.replace(MARKED_BLOCK_RE, (_match, content: string) => box(content.trim(), '', mode));
}

/** Starts with a block element, i.e. a whole section rather than words in a sentence. */
const BLOCK_START = /^<(p|h[1-6]|ul|ol|div|table|blockquote|img|hr|pre)\b/i;

/**
 * Box one branch's content. The editor wraps each Liquid tag in a <span>, so a
 * branch's content starts with that span's close and ends with the next one's
 * open; the box goes between them.
 */
function boxBranch(content: string, label: string | null, mode: 'web' | 'email'): string {
  if (label === null) return content;
  const match = content.match(/^(\s*(?:<\/span\s*>)?\s*)([\s\S]*?)(\s*(?:<span\b[^>]*>)?\s*)$/);
  if (!match || !BLOCK_START.test(match[2])) return content;
  return `${match[1]}${box(match[2], label, mode)}${match[3]}`;
}

const IF_BLOCK_RE = /\{%-?\s*if\b[\s\S]*?\{%-?\s*endif\s*-?%\}/g;
const BRANCH_TAG_RE = /\{%-?\s*(if|elsif|else|endif)\b\s*([\s\S]*?)\s*-?%\}/g;

/**
 * Wrap each design-specific conditional section in a "Just for you" box,
 * inside its Liquid branch so only the branch the reader gets is shown.
 * Expects Liquid tags already normalized (entities decoded, whitespace collapsed).
 */
export function boxConditionalSections(html: string, mode: 'web' | 'email'): string {
  return html.replace(IF_BLOCK_RE, (block) => {
    const tags = [...block.matchAll(BRANCH_TAG_RE)];
    const branches = tags.slice(0, -1).map((tag, i) => ({
      tag: tag[0],
      condition: tag[1] === 'else' ? null : tag[2],
      content: block.slice(tag.index! + tag[0].length, tags[i + 1].index),
    }));
    const labels = branchLabels(branches.map(b => b.condition));
    return branches.map((b, i) => b.tag + boxBranch(b.content, labels[i], mode)).join('')
      + tags[tags.length - 1][0];
  });
}
