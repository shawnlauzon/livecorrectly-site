'use client';

import React from 'react';
import { X } from 'lucide-react';
import { mergeAttributes } from '@tiptap/core';
import { EmailNode } from '@react-email/editor/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import type { ReactNodeViewProps } from '@tiptap/react';
import type { SlashCommandItem } from '@react-email/editor/ui';
import { ONE_PARAGRAPH_OPEN, ONE_PARAGRAPH_LINES_OPEN, ONE_PARAGRAPH_CLOSE } from '@/lib/newsletter/one-paragraph';

/**
 * "One paragraph" block: its paragraphs and if-then boxes (one sentence per
 * branch) read as a single paragraph, joined with a space (sentences) or a
 * line break (one line per paragraph, e.g. a list of facts). Saves as markers around the content;
 * joinOneParagraphs() joins them when the editor produces its HTML.
 */

export const ONE_PARAGRAPH = 'One paragraph';
/** Stone, dashed: no fill, so it never looks like one of the coloured boxes */
const BORDER = '#C9C2B4';
const LABEL = '#45585B';

function OneParagraphView({ node, editor, getPos, updateAttributes }: ReactNodeViewProps) {
  const joinWith: string = node.attrs.joinWith ?? 'space';
  /** Keep the content, drop the block. */
  const unwrap = () => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    editor.chain().focus().command(({ tr }) => {
      tr.replaceWith(pos, pos + node.nodeSize, node.content);
      return true;
    }).run();
  };

  return (
    <NodeViewWrapper data-type="one-paragraph">
      <div data-section-box style={{ position: 'relative', border: `1.5px dashed ${BORDER}`, borderRadius: 8, padding: '4px 14px 8px', margin: '12px 0' }}>
        <div
          contentEditable={false}
          style={{ fontSize: '0.75em', fontWeight: 'bold', color: LABEL, paddingTop: 4, userSelect: 'none' }}
        >
          {ONE_PARAGRAPH}
          <label style={{ fontWeight: 'normal', marginLeft: 10 }}>
            joined with{' '}
            <select
              value={joinWith}
              onChange={(e) => updateAttributes({ joinWith: e.target.value })}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ fontSize: 'inherit', border: `1px solid ${BORDER}`, borderRadius: 4, background: '#fff', color: LABEL }}
            >
              <option value="space">a space</option>
              <option value="line">a line break</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          contentEditable={false}
          onClick={unwrap}
          onMouseDown={(e) => e.stopPropagation()}
          title="Remove the block (keeps the text as separate paragraphs)"
          style={{
            position: 'absolute', top: 4, right: 4, width: 22, height: 22, lineHeight: 1,
            background: 'transparent', border: 'none', color: LABEL, cursor: 'pointer', userSelect: 'none',
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
}

export const OneParagraphNode = EmailNode.create({
  name: 'oneParagraph',
  group: 'block',
  content: 'block+',

  addAttributes() {
    return {
      joinWith: {
        default: 'space',
        parseHTML: (el) => (el.getAttribute('data-join-with') === 'line' ? 'line' : 'space'),
        renderHTML: (attrs) => (attrs.joinWith === 'line' ? { 'data-join-with': 'line' } : {}),
      },
    };
  },

  parseHTML() {
    // Above the default 50 so StarterKit's generic `div:not([data-type])`
    // node doesn't claim it when pasted HTML is parsed.
    return [{ tag: 'div[data-type="one-paragraph"]', priority: 100 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'one-paragraph' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(OneParagraphView);
  },

  renderToReactEmail({ children, node }) {
    const open = node.attrs?.joinWith === 'line' ? ONE_PARAGRAPH_LINES_OPEN : ONE_PARAGRAPH_OPEN;
    return (
      <>
        <span dangerouslySetInnerHTML={{ __html: open }} />
        {children}
        <span dangerouslySetInnerHTML={{ __html: ONE_PARAGRAPH_CLOSE }} />
      </>
    );
  },
});

/** Slash command: start a One paragraph block around the paragraph it's typed in. */
export const ONE_PARAGRAPH_COMMAND: SlashCommandItem = {
  title: ONE_PARAGRAPH,
  description: 'Join sentences and if-then boxes into one paragraph',
  searchTerms: ['one paragraph', 'paragraph', 'join', 'sentence', 'inline'],
  icon: <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1 }}>¶</span>,
  category: 'Conditionals',
  command: ({ editor, range }) => {
    const chain = editor.chain().focus().deleteRange(range);
    if (editor.isActive('oneParagraph')) {
      chain.run();
      return;
    }
    chain.wrapIn('oneParagraph').run();
  },
};
