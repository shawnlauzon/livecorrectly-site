// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { Editor, getSchema } from '@tiptap/core';
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { StarterKit } from '@react-email/editor/extensions';
import { ConditionalBlockNode, ConditionalBranchNode, ConditionalKeymap } from '@/app/admin/newsletters/[id]/[number]/conditional-node';
import { JustForYouNode } from '@/app/admin/newsletters/[id]/[number]/just-for-you-node';
import { OneParagraphNode } from '@/app/admin/newsletters/[id]/[number]/one-paragraph-node';
import {
  pickSectionAtPoint,
  insertLineBesideSection,
  deleteEmptyLineAfterSection,
  SECTION_EDGE_OUTSIDE,
  SECTION_EDGE_INSIDE,
  SectionSelect,
} from '@/app/admin/newsletters/[id]/[number]/section-select';

const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

describe('pickSectionAtPoint', () => {
  const box = rect(100, 100, 300, 200);

  it('picks a box when the point is on its border', () => {
    expect(pickSectionAtPoint([box], 100, 150)).toBe(0);
    expect(pickSectionAtPoint([box], 200, 200)).toBe(0);
  });

  it('picks a box when the point is just outside it', () => {
    expect(pickSectionAtPoint([box], 100 - SECTION_EDGE_OUTSIDE, 150)).toBe(0);
    expect(pickSectionAtPoint([box], 200, 200 + SECTION_EDGE_OUTSIDE)).toBe(0);
  });

  it('picks a box when the point is just inside its edge', () => {
    expect(pickSectionAtPoint([box], 300 - SECTION_EDGE_INSIDE, 150)).toBe(0);
    expect(pickSectionAtPoint([box], 200, 100 + SECTION_EDGE_INSIDE)).toBe(0);
  });

  it('picks nothing well inside or well outside a box', () => {
    expect(pickSectionAtPoint([box], 200, 150)).toBeNull();
    expect(pickSectionAtPoint([box], 100 - SECTION_EDGE_OUTSIDE - 1, 150)).toBeNull();
    expect(pickSectionAtPoint([box], 200, 200 + SECTION_EDGE_OUTSIDE + 1)).toBeNull();
    // Beside the band's corner, not near any edge
    expect(pickSectionAtPoint([box], 50, 150)).toBeNull();
  });

  it('picks the inner box on its own edge, the outer box on the outer edge', () => {
    const outer = rect(100, 100, 300, 300);
    const inner = rect(130, 150, 270, 250); // listed after its outer box, as in the document
    expect(pickSectionAtPoint([outer, inner], 130, 200)).toBe(1);
    expect(pickSectionAtPoint([outer, inner], 100, 200)).toBe(0);
  });

  it('between two stacked boxes, picks the nearer one', () => {
    const upper = rect(100, 100, 300, 200);
    const lower = rect(100, 212, 300, 300); // 12px gap
    expect(pickSectionAtPoint([upper, lower], 200, 203)).toBe(0);
    expect(pickSectionAtPoint([upper, lower], 200, 209)).toBe(1);
  });
});

const schema = getSchema([
  StarterKit.configure({ CodeBlockPrism: false, Link: false }),
  ConditionalBlockNode,
  ConditionalBranchNode,
  JustForYouNode,
  OneParagraphNode,
]);

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const jfy = (text: string) => ({ type: 'justForYou', content: [para(text)] });

function stateWith(content: unknown[]) {
  return EditorState.create({ schema, doc: schema.nodeFromJSON({ type: 'doc', content }) });
}

function run(state: EditorState, side: 'before' | 'after') {
  let tr: Transaction | undefined;
  const handled = insertLineBesideSection(side)(state, (t) => { tr = t; });
  return { handled, next: tr ? state.apply(tr) : state };
}

describe('insertLineBesideSection', () => {
  it('adds an empty line between two boxes, with the cursor in it', () => {
    const state = stateWith([jfy('one'), jfy('two')]);
    const selected = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)));

    const { handled, next } = run(selected, 'after');

    expect(handled).toBe(true);
    expect(next.doc.childCount).toBe(3);
    expect(next.doc.child(1).type.name).toBe('paragraph');
    expect(next.doc.child(1).content.size).toBe(0);
    expect(next.selection).toBeInstanceOf(TextSelection);
    expect(next.selection.$from.parent).toBe(next.doc.child(1));
  });

  it('adds an empty line before a box', () => {
    const state = stateWith([jfy('one')]);
    const selected = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)));

    const { next } = run(selected, 'before');

    expect(next.doc.child(0).type.name).toBe('paragraph');
    expect(next.doc.child(1).type.name).toBe('justForYou');
    expect(next.selection.$from.parent).toBe(next.doc.child(0));
  });

  it('works for a One paragraph block and an if-then box', () => {
    const state = stateWith([
      { type: 'oneParagraph', content: [para('a')] },
      { type: 'conditionalBlock', content: [{ type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'x' }, content: [para('b')] }] },
    ]);
    const first = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)));
    expect(run(first, 'after').next.doc.child(1).type.name).toBe('paragraph');

    const ifPos = state.doc.child(0).nodeSize;
    const second = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, ifPos)));
    expect(run(second, 'after').next.doc.lastChild!.type.name).toBe('paragraph');
  });

  it('leaves Enter alone when no box is selected', () => {
    const state = stateWith([para('text'), jfy('one')]);
    const cursor = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2)));
    expect(run(cursor, 'after').handled).toBe(false);
  });
});

const ifThen = (text: string) => ({
  type: 'conditionalBlock',
  content: [{ type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'x' }, content: [para(text)] }],
});

describe('deleteEmptyLineAfterSection (Backspace)', () => {
  const backspace = (state: EditorState) => {
    let tr: Transaction | undefined;
    const handled = deleteEmptyLineAfterSection(state, (t) => { tr = t; });
    return { handled, next: tr ? state.apply(tr) : state };
  };
  const cursorInEmptyLine = (state: EditorState) => {
    let pos = -1;
    state.doc.forEach((node, offset) => {
      if (pos < 0 && node.type.name === 'paragraph' && node.content.size === 0) pos = offset + 1;
    });
    return state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)));
  };

  it('deletes the empty line between two if-then boxes, and the boxes stay apart', () => {
    const state = cursorInEmptyLine(stateWith([ifThen('one'), { type: 'paragraph' }, ifThen('two')]));
    const { handled, next } = backspace(state);
    expect(handled).toBe(true);
    expect(next.doc.childCount).toBe(2);
    expect(next.doc.child(0).childCount).toBe(1); // no new branch in the first box
    expect(next.doc.child(1).textContent).toBe('two');
    // The cursor goes to the end of the box above
    expect(next.selection.$from.parent.textContent).toBe('one');
    expect(next.selection.$from.parentOffset).toBe(3);
  });

  it('works after a "Just for you" box too', () => {
    const state = cursorInEmptyLine(stateWith([jfy('one'), { type: 'paragraph' }, para('after')]));
    const { next } = backspace(state);
    expect(next.doc.childCount).toBe(2);
    expect(next.doc.child(0).childCount).toBe(1);
  });

  it('leaves Backspace alone elsewhere', () => {
    // An empty line after ordinary text
    expect(backspace(cursorInEmptyLine(stateWith([para('text'), { type: 'paragraph' }, ifThen('two')]))).handled).toBe(false);
    // A line with words after a box
    const state = stateWith([ifThen('one'), para('words')]);
    const atStart = state.apply(state.tr.setSelection(TextSelection.create(state.doc, state.doc.child(0).nodeSize + 1)));
    expect(backspace(atStart).handled).toBe(false);
  });
});

describe('Backspace in the editor', () => {
  it('deletes an empty line between two if-then boxes rather than adding a branch', () => {
    const editor = new Editor({
      extensions: [StarterKit.configure({ CodeBlockPrism: false, Link: false }), ConditionalBlockNode, ConditionalBranchNode, ConditionalKeymap, SectionSelect],
      content: { type: 'doc', content: [ifThen('one'), { type: 'paragraph' }, ifThen('two')] },
    });
    let pos = -1;
    editor.state.doc.descendants((node, p) => {
      if (pos < 0 && node.type.name === 'paragraph' && node.content.size === 0) pos = p + 1;
    });
    editor.commands.setTextSelection(pos);
    editor.commands.keyboardShortcut('Backspace');

    const blocks: number[] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'conditionalBlock') blocks.push(node.childCount);
      return node.type.name !== 'conditionalBlock';
    });
    expect(blocks).toEqual([1, 1]);
    editor.destroy();
  });
});
