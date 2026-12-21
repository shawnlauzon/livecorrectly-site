// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor, type JSONContent } from '@tiptap/core';
import { StarterKit } from '@react-email/editor/extensions';
import { BraceShortcuts } from '@/app/admin/newsletters/[id]/[number]/brace-shortcuts';
import { InlineConditionNode } from '@/app/admin/newsletters/[id]/[number]/inline-condition-node';
import { ConditionalBlockNode, ConditionalBranchNode } from '@/app/admin/newsletters/[id]/[number]/conditional-node';
import { VariableNode, VARIABLE_BUBBLE_KEY } from '@/app/admin/newsletters/[id]/[number]/variable-node';

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

/** Type `{%` at the end of the given paragraph, the way the input rule sees keystrokes. */
async function typeBraceAt(text: string) {
  editor = new Editor({
    extensions: [StarterKit.configure({ CodeBlockPrism: false, Link: false }), InlineConditionNode, ConditionalBlockNode, ConditionalBranchNode, BraceShortcuts],
    content: { type: 'doc', content: [{ type: 'paragraph', content: text ? [{ type: 'text', text: `${text}{` }] : [{ type: 'text', text: '{' }] }] },
  });
  const end = editor.state.doc.content.size - 1;
  editor.commands.setTextSelection(end);
  editor.commands.insertContent('%', { applyInputRules: true });
  // TipTap applies input rules for inserted content a tick later
  await new Promise(resolve => setTimeout(resolve, 0));
  return editor.getJSON();
}

/** The first node of a type, anywhere (the starter kit wraps the body in a container). */
function find(node: JSONContent, type: string): JSONContent | undefined {
  if (node.type === type) return node;
  for (const child of node.content ?? []) {
    const hit = find(child, type);
    if (hit) return hit;
  }
  return undefined;
}

describe('typing {%', () => {
  it('in a sentence adds an IF and an END chip', async () => {
    const doc = await typeBraceAt('You are ');
    const line = find(doc, 'paragraph')!.content!;
    expect(line.map(n => n.type)).toEqual(['text', 'inlineCondition', 'inlineCondition']);
    expect(line[1].attrs?.tagType).toBe('if');
    expect(line[2].attrs?.tagType).toBe('endif');
    expect(editor!.isActive('inlineCondition', { tagType: 'if' })).toBe(true);
  });

  it('on an empty line still adds an if-then box', async () => {
    const doc = await typeBraceAt('');
    expect(find(doc, 'conditionalBlock')).toBeTruthy();
  });
});

describe('typing {{', () => {
  it('adds a variable chip and shows its pop-up at once, so the next letter goes into its search', async () => {
    editor = new Editor({
      extensions: [StarterKit.configure({ CodeBlockPrism: false, Link: false }), VariableNode, BraceShortcuts],
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi {' }] }] },
    });
    const metas: unknown[] = [];
    editor.on('transaction', ({ transaction }) => metas.push(transaction.getMeta(VARIABLE_BUBBLE_KEY)));
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent('{', { applyInputRules: true });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(editor.isActive('variableNode')).toBe(true);
    // Not after the bubble menu's 250ms wait: a quick "t" would replace the chip
    expect(metas).toContain('show');
  });
});
