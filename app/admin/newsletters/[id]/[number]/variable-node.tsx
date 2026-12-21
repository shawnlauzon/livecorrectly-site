'use client';

import React, { useState, useEffect } from 'react';
import { PluginKey } from '@tiptap/pm/state';
import { EmailNode } from '@react-email/editor/core';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import type { SlashCommandItem } from '@react-email/editor/ui';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';
import { FieldPicker, type PickedBy } from './field-picker';

const KNOWN_PROPERTIES = EMAIL_FIELDS.map(f => ({ key: f.key, label: f.label }));

/** The variable's pop-up (a bubble menu). A transaction with meta 'show' on it shows the pop-up at once. */
export const VARIABLE_BUBBLE_KEY = new PluginKey('variableBubbleMenu');

/**
 * VariableEditForm — edit UI rendered inside a BubbleMenu when a
 * variableNode is selected. Shows a property dropdown and default value input.
 */
export function VariableEditForm() {
  const { editor } = useCurrentEditor();

  const attrs = useEditorState({
    editor: editor!,
    selector: ({ editor: e }) => {
      if (!e?.isActive('variableNode')) return null;
      return e.getAttributes('variableNode') as {
        variableId: string;
        default: string;
        capitalize: boolean;
        lowercase: boolean;
      };
    },
  });

  const selectedPos = useEditorState({
    editor: editor!,
    selector: ({ editor: e }) => (e?.isActive('variableNode') ? e.state.selection.from : null),
  });

  const [draftId, setDraftId] = useState(attrs?.variableId ?? '');
  const [draftDefault, setDraftDefault] = useState(attrs?.default ?? '');
  const [draftCapitalize, setDraftCapitalize] = useState(attrs?.capitalize ?? false);
  const [draftLowercase, setDraftLowercase] = useState(attrs?.lowercase ?? false);

  // Sync drafts when the selected node changes.
  useEffect(() => {
    if (attrs) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync external attr → local draft
      setDraftId(attrs.variableId);
      setDraftDefault(attrs.default);
      setDraftCapitalize(attrs.capitalize);
      setDraftLowercase(attrs.lowercase);
    }
    // Only re-sync when the specific attribute values change, not the attrs object ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attrs?.variableId, attrs?.default, attrs?.capitalize, attrs?.lowercase]);

  /** Push current draft values to the node, preserving selection. */
  const updateNode = (overrides: Partial<{ variableId: string; default: string; capitalize: boolean; lowercase: boolean }> = {}) => {
    if (!editor) return;
    const id = overrides.variableId ?? draftId;
    if (!id.trim()) return;
    const pos = editor.state.selection.from;
    editor.chain()
      .updateAttributes('variableNode', {
        variableId: id.trim(),
        default: (overrides.default ?? draftDefault).trim(),
        capitalize: overrides.capitalize ?? draftCapitalize,
        lowercase: overrides.lowercase ?? draftLowercase,
      })
      .setNodeSelection(pos)
      .run();
  };

  /** Set the variable's field; picked by keyboard, the cursor goes back to the text after it. */
  const pickProperty = (key: string, by: PickedBy) => {
    if (!editor) return;
    setDraftId(key);
    if (by === 'mouse') {
      updateNode({ variableId: key });
      return;
    }
    const pos = editor.state.selection.from;
    editor.chain()
      .updateAttributes('variableNode', { variableId: key })
      .setTextSelection(pos + 1)
      .focus()
      .run();
  };

  /** Esc on a variable that has no field yet: take it out again. */
  const removeEmptyVariable = () => {
    editor?.chain().deleteSelection().focus().run();
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 8, minWidth: 240 }}
    >
      <label style={{ fontSize: 11, fontWeight: 600, color: '#6E688A', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', flexDirection: 'column', gap: 3 }}>
        property
        <FieldPicker
          // A new picker for each variable selected, so a fresh `{{` opens with the search focused
          key={selectedPos ?? 'none'}
          fields={KNOWN_PROPERTIES}
          value={draftId}
          autoFocus={!attrs?.variableId}
          onPick={pickProperty}
          onCancel={attrs?.variableId ? undefined : removeEmptyVariable}
          style={{ textTransform: 'none', letterSpacing: 'normal', fontWeight: 400, color: '#221B3D' }}
        />
      </label>
      <label style={{ fontSize: 11, fontWeight: 600, color: '#6E688A', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', flexDirection: 'column', gap: 3 }}>
        default
        <input
          type="text"
          value={draftDefault}
          onChange={(e) => { setDraftDefault(e.target.value); updateNode({ default: e.target.value }); }}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="If not set"
          style={{ fontSize: 13, padding: '5px 7px', border: '1px solid #E6E1F4', borderRadius: 4, outline: 'none', width: '100%' }}
        />
      </label>
      <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, color: '#221B3D', cursor: 'pointer', userSelect: 'none' }}>
        <input
          type="checkbox"
          checked={draftCapitalize}
          onChange={(e) => {
            // Capitalize and Lowercase are mutually exclusive.
            const checked = e.target.checked;
            setDraftCapitalize(checked);
            if (checked) setDraftLowercase(false);
            updateNode({ capitalize: checked, ...(checked ? { lowercase: false } : {}) });
          }}
          style={{ margin: 0 }}
        />
        Capitalize
      </label>
      <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, color: '#221B3D', cursor: 'pointer', userSelect: 'none' }}>
        <input
          type="checkbox"
          checked={draftLowercase}
          onChange={(e) => {
            const checked = e.target.checked;
            setDraftLowercase(checked);
            if (checked) setDraftCapitalize(false);
            updateNode({ lowercase: checked, ...(checked ? { capitalize: false } : {}) });
          }}
          style={{ margin: 0 }}
        />
        Lowercase
      </label>
    </div>
  );
}

/** Liquid output tag for a variable node, e.g. `{{ first_name | default: 'there' | capitalize }}`. */
export function liquidTag(attrs: Record<string, unknown>): string {
  const filters: string[] = [];
  if (attrs.default) filters.push(`default: '${attrs.default}'`);
  if (attrs.capitalize) filters.push('capitalize');
  if (attrs.lowercase) filters.push('downcase');
  const filterStr = filters.length ? ` | ${filters.join(' | ')}` : '';
  return `{{ ${attrs.variableId}${filterStr} }}`;
}

/**
 * VariableNode — inline atom node for substitution variables.
 * Renders as a styled <span> in the editor (via renderHTML + CSS).
 * Serializes to Liquid output tag syntax ({{ var | filter }}) via renderToReactEmail.
 * The send pipeline converts Liquid to final values at render time.
 * Edit UI is a BubbleMenu wired up in page.tsx.
 */
export const VariableNode = EmailNode.create({
  name: 'variableNode',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    // Each attribute reads back the data-* attribute it renders to, so chips
    // survive copy/paste (clipboard HTML is re-parsed through parseHTML).
    return {
      variableId: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-variable-id') ?? '',
        renderHTML: (attrs) => ({ 'data-variable-id': attrs.variableId }),
      },
      default: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-variable-default') ?? '',
        renderHTML: (attrs) => ({ 'data-variable-default': attrs.default }),
      },
      capitalize: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-variable-capitalize') === 'true',
        renderHTML: (attrs) => (attrs.capitalize ? { 'data-variable-capitalize': 'true' } : {}),
      },
      lowercase: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-variable-lowercase') === 'true',
        renderHTML: (attrs) => (attrs.lowercase ? { 'data-variable-lowercase': 'true' } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-variable-id]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', HTMLAttributes, node.attrs.variableId ? liquidTag(node.attrs) : '{{ … }}'];
  },

  renderToReactEmail({ node }) {
    if (!node.attrs?.variableId) return <span />;

    // Use dangerouslySetInnerHTML so React doesn't HTML-encode the Liquid
    // syntax (e.g. single quotes in default filters becoming &#x27;).
    return <span dangerouslySetInnerHTML={{ __html: liquidTag(node.attrs) }} />;
  },
});

/**
 * Slash command entry for inserting a variable node.
 */
export const VARIABLE: SlashCommandItem = {
  title: 'Variable',
  description: 'Insert a personalization variable',
  searchTerms: ['variable', 'var', 'personalization', 'merge', 'template'],
  icon: <span style={{ fontFamily: 'monospace', fontSize: 14, fontWeight: 600 }}>{'{ }'}</span>,
  category: 'Text',
  command: ({ editor, range }) => {
    const insertPos = range.from;
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .insertContent({
        type: 'variableNode',
        attrs: {},
      })
      .setNodeSelection(insertPos)
      .run();
  },
};
