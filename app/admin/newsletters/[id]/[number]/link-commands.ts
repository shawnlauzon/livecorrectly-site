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
