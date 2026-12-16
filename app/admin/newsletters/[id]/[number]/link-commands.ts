import type { Editor } from '@tiptap/core';

/**
 * Link the selection to `href`, or — with only a cursor inside a link — change
 * that whole link.
 *
 * Every link box writes through here so `data-relative` is always stated:
 * setMark() merges into a link the selection already covers, so leaving the
 * attribute out would keep an old "Relative to chart page" flag on a link that
 * now holds an absolute address, and resolveRelativeLinks() would send it as a
 * broken chart-page link.
 */
export function applyLinkToSelection(editor: Editor, href: string, isRelative: boolean): void {
  const chain = editor.chain();
  if (editor.state.selection.empty) chain.extendMarkRange('link');
  chain.setMark('link', { href, 'data-relative': isRelative ? 'true' : null }).run();
}

/** Where a link should go, noted before something slow (an upload) happens. */
export interface LinkTarget {
  from: number;
  to: number;
  doc: Editor['state']['doc'];
}

/** The current selection and document, to link later with applyLinkToRange(). */
export function captureLinkTarget(editor: Editor): LinkTarget {
  const { from, to } = editor.state.selection;
  return { from, to, doc: editor.state.doc };
}

/**
 * Link the words that were selected at capture time (an uploaded image's
 * address arrives seconds later, when the cursor may be elsewhere). Links
 * nothing and returns false when the text changed in between, since the
 * positions may no longer point at the same words.
 */
export function applyLinkToRange(editor: Editor, target: LinkTarget, href: string): boolean {
  if (!editor.state.doc.eq(target.doc)) return false;
  editor.commands.setTextSelection({ from: target.from, to: target.to });
  applyLinkToSelection(editor, href, false);
  return true;
}
