'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { Extension, Mark, Node, getMarkRange, type Editor } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { history, redo, undo } from '@tiptap/pm/history';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Link as LinkIcon } from 'lucide-react';
import { toast } from 'sonner';
import { docToLinkedText, linkedTextToDoc, type LinkedTextDoc } from '@/lib/newsletter/linked-text';
import { LinkChoiceForm } from './link-choice-form';
import { validateLinkHref } from './link-href';
import styles from './editor.module.css';

// The box holds only paragraphs of text and links: nothing else can be saved
const LinkedDoc = Node.create({ name: 'doc', topNode: true, content: 'paragraph+' });
const LinkedParagraph = Node.create({
  name: 'paragraph',
  group: 'block',
  content: 'text*',
  parseHTML: () => [{ tag: 'p' }],
  renderHTML: () => ['p', 0],
});
const LinkedText = Node.create({ name: 'text', group: 'inline' });

const LinkedLink = Mark.create({
  name: 'link',
  // Typing at a link's end doesn't extend it
  inclusive: false,
  addAttributes: () => ({
    href: { default: '', rendered: false },
    relative: { default: false, rendered: false },
  }),
  // Pasted or dropped links stay links only with an address a link box accepts
  parseHTML: () => [{
    tag: 'a[href]',
    getAttrs: (el) => {
      const relative = el.getAttribute('data-relative') === 'true';
      const href = validateLinkHref(el.getAttribute('href') ?? '', relative);
      return href ? { href, relative } : false;
    },
  }],
  renderHTML: ({ mark }) => [
    'a',
    {
      href: mark.attrs.href,
      title: mark.attrs.href,
      ...(mark.attrs.relative ? { 'data-relative': 'true' } : {}),
    },
    0,
  ],
});

const LinkedHistory = Extension.create({
  name: 'linkedHistory',
  addProseMirrorPlugins: () => [history()],
  addKeyboardShortcuts() {
    return {
      'Mod-z': () => undo(this.editor.state, this.editor.view.dispatch),
      'Mod-Shift-z': () => redo(this.editor.state, this.editor.view.dispatch),
      'Mod-y': () => redo(this.editor.state, this.editor.view.dispatch),
    };
  },
});

// A single-line box (a P.S.) has no new lines
const SingleLine = Extension.create({
  name: 'singleLine',
  addKeyboardShortcuts: () => ({
    Enter: () => true,
    'Shift-Enter': () => true,
    'Mod-Enter': () => true,
  }),
});

/** The words a link box is open for, and the document then (an upload takes seconds). */
interface OpenLink {
  from: number;
  to: number;
  href: string;
  relative: boolean;
  doc: PMNode;
}

/** The link around `pos` (or the selection's start), if there is one. */
function linkAt(editor: Editor, pos: number): OpenLink | null {
  const type = editor.schema.marks.link;
  const range = getMarkRange(editor.state.doc.resolve(pos), type);
  if (!range) return null;
  const mark = editor.state.doc.nodeAt(range.from)?.marks.find((m) => m.type === type);
  if (!mark) return null;
  return { ...range, href: mark.attrs.href, relative: mark.attrs.relative, doc: editor.state.doc };
}

interface LinkedTextBoxProps {
  /** The saved text: words linked as `<a href="…">words</a>` (see lib/newsletter/linked-text.ts). */
  value: string;
  onChange: (value: string) => void;
  /** A note: lines and blank lines (new paragraphs). A P.S. is one line. */
  multiline?: boolean;
  /** The issue being edited (left out of "Link to a page"); null outside an issue. */
  currentNumber: number | null;
  placeholder?: string;
  ariaLabel: string;
}

/**
 * A P.S. or newsletter note box that shows its links as linked words. The
 * link button (or a click on linked words) opens the shared link box
 * (LinkChoiceForm): select words to link them, or change or remove a link.
 * It saves the same text as before: linked words as `<a href>` tags.
 */
export function LinkedTextBox({ value, onChange, multiline = false, currentNumber, placeholder, ariaLabel }: LinkedTextBoxProps) {
  const [open, setOpen] = useState<OpenLink | null>(null);
  // The latest onChange and the value last sent, read from the editor's handlers
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const sent = useRef(value);
  // The editor, for its click handler (set once it exists)
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      LinkedDoc,
      LinkedParagraph,
      LinkedText,
      LinkedLink,
      LinkedHistory,
      ...(multiline ? [] : [SingleLine]),
      ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
    ],
    content: linkedTextToDoc(value, multiline),
    editorProps: {
      attributes: {
        class: `${styles.linkedTextBox}${multiline ? ` ${styles.linkedTextBoxMultiline}` : ''}`,
        role: 'textbox',
        'aria-label': ariaLabel,
        'aria-multiline': multiline ? 'true' : 'false',
      },
      // Clicking linked words opens their link box
      handleClick: (view, pos) => {
        const current = editorRef.current;
        if (!current) return false;
        const link = linkAt(current, pos);
        if (!link) return false;
        setOpen(link);
        return true;
      },
    },
    onUpdate: ({ editor: updated }) => {
      const next = docToLinkedText(updated.getJSON() as LinkedTextDoc, multiline);
      sent.current = next;
      onChangeRef.current(next);
      // Pasting several lines into a single-line box: show what's saved (one line)
      if (!multiline && updated.state.doc.childCount > 1) {
        queueMicrotask(() => updated.commands.setContent(linkedTextToDoc(next, false), { emitUpdate: false }));
      }
    },
  });
  useEffect(() => { editorRef.current = editor; }, [editor]);

  // A value set from outside (an issue loaded, a P.S. removed above this one)
  useEffect(() => {
    if (!editor || value === sent.current) return;
    sent.current = value;
    editor.chain().setMeta('addToHistory', false).setContent(linkedTextToDoc(value, multiline), { emitUpdate: false }).run();
  }, [editor, value, multiline]);

  const startLink = () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    const link = linkAt(editor, from);
    // The cursor or selection inside one link: change or remove it
    if (link && to <= link.to) {
      setOpen(link);
      return;
    }
    if (empty) {
      toast('Select the words to link first.');
      return;
    }
    setOpen({ from, to, href: '', relative: false, doc: editor.state.doc });
  };

  const apply = (target: OpenLink, href: string | null, relative: boolean) => {
    if (!editor) return;
    // The words may have changed while the box was open (an upload takes seconds)
    if (editor.state.doc !== target.doc) {
      toast('The text changed, so nothing was linked. Select the words and try again.');
      return;
    }
    const chain = editor.chain().setTextSelection({ from: target.from, to: target.to });
    (href ? chain.setMark('link', { href, relative }) : chain.unsetMark('link')).run();
  };

  return (
    <div className={styles.linkedTextRow}>
      <EditorContent editor={editor} className={styles.linkedTextContent} />
      <span className={styles.postscriptLinkWrap}>
        <button
          type="button"
          className={styles.removeButton}
          title="Link selected words"
          aria-label="Link selected words"
          // Keep the box's selection: a mousedown on the button would move focus
          onMouseDown={(e) => e.preventDefault()}
          onClick={startLink}
        >
          <LinkIcon size={18} aria-hidden="true" />
        </button>
        {open && (
          <LinkChoiceForm<OpenLink>
            layout="popup"
            initialHref={open.href}
            initialRelative={open.relative}
            allowRelative
            currentNumber={currentNumber}
            onApply={(href, relative) => apply(open, href, relative)}
            onRemove={() => apply(open, null, false)}
            onClose={() => setOpen(null)}
            prepareUpload={() => open}
            onUploaded={(url, target) => apply(target, url, false)}
          />
        )}
      </span>
    </div>
  );
}

/** A saved P.S. or note shown read-only, its links as linked words (their address on hover). */
export function LinkedTextView({ value }: { value: string }) {
  const doc = linkedTextToDoc(value, true);
  return (
    <>
      {doc.content.map((paragraph, i) => (
        <React.Fragment key={i}>
          {i > 0 && '\n'}
          {(paragraph.content ?? []).map((node, j) => {
            const link = node.marks?.find((mark) => mark.type === 'link');
            return link ? (
              <span key={j} className={styles.linkedTextViewLink} title={link.attrs.href}>{node.text}</span>
            ) : (
              <React.Fragment key={j}>{node.text}</React.Fragment>
            );
          })}
        </React.Fragment>
      ))}
    </>
  );
}
