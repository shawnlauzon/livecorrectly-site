// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@react-email/editor/extensions';
import { applyLinkToRange, captureLinkTarget } from '@/app/admin/newsletters/[id]/[number]/link-commands';

const URL = 'https://www.livecorrectly.com/i/a.jpg';
let editor: Editor;

function make(html: string) {
  editor = new Editor({ extensions: [StarterKit.configure({ CodeBlockPrism: false })], content: html });
  return editor;
}
afterEach(() => editor?.destroy());

/** Document positions of `words` (the editor wraps content in a container node). */
function rangeOf(words: string): { from: number; to: number } {
  let found: { from: number; to: number } | null = null;
  editor.state.doc.descendants((node, pos) => {
    const i = node.isText ? node.text!.indexOf(words) : -1;
    if (!found && i >= 0) found = { from: pos + i, to: pos + i + words.length };
  });
  if (!found) throw new Error(`"${words}" not in the document`);
  return found;
}

const linked = () =>
  [...editor.view.dom.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);

// An upload takes seconds; the link goes on the words selected when
// "Upload image" was clicked, never on wherever the cursor is when it ends.
describe('applyLinkToRange', () => {
  it('links the words selected at click time even after the selection moved', () => {
    make('<p>See the chart here.</p>');
    editor.commands.setTextSelection(rangeOf('the chart'));
    const target = captureLinkTarget(editor);
    editor.commands.setTextSelection(2); // reader clicked elsewhere meanwhile
    expect(applyLinkToRange(editor, target, URL)).toBe(true);
    expect(linked()).toEqual([['the chart', URL]]);
  });

  it('links nothing when the text changed during the upload', () => {
    make('<p>See the chart here.</p>');
    editor.commands.setTextSelection(rangeOf('the chart'));
    const target = captureLinkTarget(editor);
    editor.commands.insertContentAt(rangeOf('See').from, 'Now ');
    expect(applyLinkToRange(editor, target, URL)).toBe(false);
    expect(linked()).toEqual([]);
  });

  it('replaces the address of the link the cursor was in', () => {
    make('<p>See <a href="https://example.com">the chart</a> here.</p>');
    editor.commands.setTextSelection(rangeOf('the chart').from + 2); // cursor inside the link
    const target = captureLinkTarget(editor);
    editor.commands.setTextSelection(2);
    expect(applyLinkToRange(editor, target, URL)).toBe(true);
    expect(linked()).toEqual([['the chart', URL]]);
  });
});
