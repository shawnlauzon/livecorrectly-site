'use client';

import React from 'react';
import { X } from 'lucide-react';
import { mergeAttributes } from '@tiptap/core';
import { EmailNode } from '@react-email/editor/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import type { ReactNodeViewProps } from '@tiptap/react';
import type { SlashCommandItem } from '@react-email/editor/ui';
import { JUST_FOR_YOU, JUST_FOR_YOU_OPEN, JUST_FOR_YOU_CLOSE } from '@/lib/newsletter/just-for-you';
import { EMAIL_COLORS } from '@/lib/email/colors';

/**
 * "Just for you" block: puts its content in the "Just for you" box for every
 * reader, with no condition (e.g. a paragraph that uses the reader's
 * `{{ decision_making_strategy }}`). Saves as markers around the content;
 * boxJustForYouBlocks() draws the box when the issue is rendered.
 */

function JustForYouView({ node, editor, getPos }: ReactNodeViewProps) {
  /** Keep the content, drop the box. */
  const unwrap = () => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    editor.chain().focus().command(({ tr }) => {
      tr.replaceWith(pos, pos + node.nodeSize, node.content);
      return true;
    }).run();
  };

  return (
    <NodeViewWrapper data-type="just-for-you">
      <div
        data-section-box
        style={{
          position: 'relative',
          background: EMAIL_COLORS.actionSoft,
          borderRadius: 8,
          padding: '8px 20px',
          margin: '12px 0',
        }}
      >
        <div
          contentEditable={false}
          style={{ fontSize: '0.8em', fontWeight: 'bold', color: EMAIL_COLORS.action, paddingTop: 4, userSelect: 'none' }}
        >
          {JUST_FOR_YOU}
        </div>
        <button
          type="button"
          contentEditable={false}
          onClick={unwrap}
          onMouseDown={(e) => e.stopPropagation()}
          title="Remove the box (keeps the text)"
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            fontSize: 16,
            lineHeight: 1,
            width: 22,
            height: 22,
            background: 'transparent',
            border: 'none',
            color: EMAIL_COLORS.action,
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
}

export const JustForYouNode = EmailNode.create({
  name: 'justForYou',
  group: 'block',
  content: 'block+',

  parseHTML() {
    // Above the default 50 so StarterKit's generic `div:not([data-type])`
    // node doesn't claim it when pasted HTML is parsed.
    return [{ tag: 'div[data-type="just-for-you"]', priority: 100 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'just-for-you' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(JustForYouView);
  },

  renderToReactEmail({ children }) {
    return (
      <>
        <span dangerouslySetInnerHTML={{ __html: JUST_FOR_YOU_OPEN }} />
        {children}
        <span dangerouslySetInnerHTML={{ __html: JUST_FOR_YOU_CLOSE }} />
      </>
    );
  },
});

/** Slash command: box the paragraph it's typed in (inside a box, does nothing). */
export const JUST_FOR_YOU_COMMAND: SlashCommandItem = {
  title: 'Just for you',
  description: 'Box this paragraph as “Just for you”, for every reader',
  searchTerms: ['just for you', 'box', 'personal', 'highlight', 'callout'],
  icon: <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1 }}>JFY</span>,
  category: 'Conditionals',
  command: ({ editor, range }) => {
    const chain = editor.chain().focus().deleteRange(range);
    if (editor.isActive('justForYou')) {
      chain.run();
      return;
    }
    chain.wrapIn('justForYou').run();
  },
};
