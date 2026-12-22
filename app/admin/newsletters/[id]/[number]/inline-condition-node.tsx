'use client';

import React from 'react';
import { EmailNode } from '@react-email/editor/core';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { NEWSLETTER_FIELDS, parseCondition, parseConditionRows } from '@/lib/newsletter/condition-syntax';
import { BRANCH_COLORS, CONDITION_FIELDS, ConditionRowsEditor } from './conditional-node';

/**
 * An if-then tag inside a sentence: `{% if %}`, `{% elsif %}`, `{% else %}`
 * or `{% endif %}`, shown as a chip with ordinary text between chips. Used
 * where the words change partway through a paragraph, which an if-then box
 * (whole blocks only) can't hold. Saves as the same Liquid tag it came from.
 */

export type InlineTagType = 'if' | 'elsif' | 'else' | 'endif';

export interface InlineConditionAttrs {
  tagType: string;
  condition: string;
}

/** The Liquid tag a chip stands for. */
export function inlineTagText({ tagType, condition }: InlineConditionAttrs): string {
  if (tagType === 'if' || tagType === 'elsif') return `{% ${tagType} ${condition} %}`;
  return tagType === 'endif' ? '{% endif %}' : '{% else %}';
}

const TAG_WORDS: Record<string, string> = { if: 'IF', elsif: 'ELSE IF', else: 'ELSE', endif: 'END' };
const LABEL_BY_KEY = new Map(CONDITION_FIELDS.map(f => [f.key, f.label]));
const OP_WORDS: Record<string, string> = { '==': '=', '!=': '≠' };

/** The condition in the if-then pickers' words (rows joined with AND / OR), or as written when they can't show it. */
function conditionText(condition: string): string {
  const rows = parseConditionRows(condition);
  if (rows && rows.rows.length > 1) return rows.rows.map(rowText).join(rows.join === 'and' ? ' AND ' : ' OR ');
  return rowText(condition);
}

function rowText(condition: string): string {
  const parsed = parseCondition(condition);
  if (parsed?.type === 'mode' || parsed?.type === 'personalized') {
    const label = NEWSLETTER_FIELDS.find((f) => f.key === parsed.type)!.label;
    return `${label} ${OP_WORDS[parsed.op] ?? parsed.op} ${parsed.value}`;
  }
  if (parsed?.type !== 'chart') return condition;
  const { field, op, value } = parsed;
  const label = LABEL_BY_KEY.get(field) ?? field;
  if (value === '' && op === '!=') return `${label} is not empty`;
  if (value === '' && op === '==') return `${label} is empty`;
  return `${label} ${OP_WORDS[op] ?? op} ${value}`;
}

/** What a chip shows: `IF Quality Type = Trusted`, `ELSE`, `END`. */
export function inlineConditionLabel(tagType: string, condition: string): string {
  const word = TAG_WORDS[tagType] ?? tagType;
  return tagType === 'if' || tagType === 'elsif' ? `${word} ${conditionText(condition)}` : word;
}

export function inlineConditionColors(tagType: string) {
  return BRANCH_COLORS[tagType === 'endif' ? 'if' : tagType] ?? BRANCH_COLORS.if;
}

export const InlineConditionNode = EmailNode.create({
  name: 'inlineCondition',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    // Each attribute reads back the data-* attribute it renders to, so chips
    // survive copy/paste inside the editor.
    return {
      tagType: {
        default: 'if',
        parseHTML: (el) => el.getAttribute('data-inline-condition') ?? 'if',
        renderHTML: (attrs) => ({ 'data-inline-condition': attrs.tagType }),
      },
      condition: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-condition') ?? '',
        renderHTML: (attrs) => (attrs.condition ? { 'data-condition': attrs.condition } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-inline-condition]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const colors = inlineConditionColors(node.attrs.tagType);
    return ['span', {
      ...HTMLAttributes,
      style: `background:${colors.bg};color:${colors.text};border:1px solid ${colors.border}`,
    }, inlineConditionLabel(node.attrs.tagType, node.attrs.condition)];
  },

  renderToReactEmail({ node }) {
    // The tag with its quotes left as quotes, like a variable chip. `<`, `>`
    // and `&` are escaped (a condition can be `x_months < 6`); the renderer
    // decodes entities inside Liquid tags (normalizeLiquidTags).
    const html = inlineTagText(node.attrs as InlineConditionAttrs)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  },
});

/**
 * Edits the selected IF / ELSE IF chip: the if-then pickers when they can
 * show the condition, otherwise the condition as text. Shown by a BubbleMenu
 * in page.tsx.
 */
export function InlineConditionEditForm() {
  const { editor } = useCurrentEditor();
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) => (e?.isActive('inlineCondition') ? (e.getAttributes('inlineCondition') as InlineConditionAttrs) : null),
  });
  if (!editor || !attrs) return null;
  if (attrs.tagType !== 'if' && attrs.tagType !== 'elsif') return null;

  const update = (condition: string) => {
    editor.chain().updateAttributes('inlineCondition', { condition }).run();
  };
  const colors = inlineConditionColors(attrs.tagType);

  return (
    <div
      data-inline-condition-form
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        display: 'flex', gap: 6, alignItems: 'flex-start', padding: '6px 8px',
        background: '#fff', border: `1px solid ${colors.border}`, borderRadius: 6,
        boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, color: colors.text }}>
        {attrs.tagType === 'if' ? 'IF' : 'ELSE IF'}
      </span>
      <ConditionRowsEditor condition={attrs.condition} colors={colors} onChange={update} />
    </div>
  );
}
