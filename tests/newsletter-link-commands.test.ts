// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@react-email/editor/extensions';
import { RelativeLink } from '@/app/admin/newsletters/[id]/[number]/relative-link';
import { applyLinkToSelection } from '@/app/admin/newsletters/[id]/[number]/link-commands';
import { issueWebUrl } from '@/lib/newsletter/issue-link';

const ISSUE = issueWebUrl('giving-thanks');

let editor: Editor | undefined;
afterEach(() => { editor?.destroy(); editor = undefined; });

function editorWith(html: string): Editor {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: [StarterKit.configure({ Link: false }), RelativeLink],
    content: html,
  });
  return editor;
}

/** Every linked run of text in the document: [text, href, data-relative]. */
function links(ed: Editor): [string, string, string | null][] {
  const found: [string, string, string | null][] = [];
  ed.state.doc.descendants((node) => {
    const mark = node.marks.find(m => m.type.name === 'link');
    if (mark) found.push([node.text ?? '', mark.attrs.href, mark.attrs['data-relative']]);
  });
  return found;
}

/** Select the first occurrence of `text` in the document. */
function select(ed: Editor, text: string) {
  let from = -1;
  ed.state.doc.descendants((node, pos) => {
    if (from < 0 && node.isText && node.text!.includes(text)) from = pos + node.text!.indexOf(text);
  });
  ed.commands.setTextSelection({ from, to: from + text.length });
}

describe('applyLinkToSelection', () => {
  it('links the selected words', () => {
    const ed = editorWith('<p>read the last issue now</p>');
    select(ed, 'last issue');
    applyLinkToSelection(ed, ISSUE, false);
    expect(links(ed)).toEqual([['last issue', ISSUE, null]]);
  });

  it('marks a chart-relative link as relative', () => {
    const ed = editorWith('<p>see your chart</p>');
    select(ed, 'your chart');
    applyLinkToSelection(ed, '/career', true);
    expect(links(ed)).toEqual([['your chart', '/career', 'true']]);
  });

  it('clears the relative flag of a chart link inside the selection', () => {
    const ed = editorWith('<p>read <a href="/career" data-relative="true">about</a> it</p>');
    ed.commands.selectAll();
    applyLinkToSelection(ed, ISSUE, false);
    expect(links(ed).every(([, href, relative]) => href === ISSUE && relative === null)).toBe(true);
    expect(links(ed).map(([text]) => text).join('')).toBe('read about it');
  });

  it('changes the whole link when the cursor is inside it', () => {
    const ed = editorWith('<p>read <a href="/career" data-relative="true">about this</a> now</p>');
    select(ed, 'this');
    ed.commands.setTextSelection(ed.state.selection.from);
    applyLinkToSelection(ed, ISSUE, false);
    expect(links(ed)).toEqual([['about this', ISSUE, null]]);
  });
});
