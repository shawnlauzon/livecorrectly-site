// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor, getSchema } from '@tiptap/core';
import { DOMParser, DOMSerializer } from '@tiptap/pm/model';
import { StarterKit } from '@react-email/editor/extensions';
import { composeReactEmail } from '@react-email/editor/core';
import { JustForYouNode, JUST_FOR_YOU_COMMAND } from '@/app/admin/newsletters/[id]/[number]/just-for-you-node';
import {
  boxJustForYouBlocks,
  JUST_FOR_YOU,
  JUST_FOR_YOU_OPEN,
  JUST_FOR_YOU_CLOSE,
} from '@/lib/newsletter/just-for-you';
import { resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';

const extensions = [StarterKit.configure({ CodeBlockPrism: false, Link: false }), JustForYouNode];

const boxed = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
    { type: 'justForYou', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'The more you wait, the better.' }] }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
  ],
};

// React Email's StarterKit puts the document in a `container` node
const body = (e: Editor) => e.state.doc.child(0);

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe('Just for you block in the editor', () => {
  it('saves as markers around its content, which the send pipeline boxes', async () => {
    editor = new Editor({ extensions, content: boxed });
    const { html } = await composeReactEmail({ editor });
    expect(html).toContain(JUST_FOR_YOU_OPEN);
    expect(html).toContain(JUST_FOR_YOU_CLOSE);

    const sent = boxJustForYouBlocks(html, 'email');
    expect(sent).not.toContain(JUST_FOR_YOU_OPEN);
    expect(sent).not.toContain(JUST_FOR_YOU_CLOSE);
    expect(sent).toMatch(/class="just-for-you"[\s\S]*>Just for you<\/p>[\s\S]*The more you wait, the better\.[\s\S]*<\/table>[\s\S]*After/);
  });

  it('wraps the paragraph where the slash command is typed', () => {
    editor = new Editor({
      extensions,
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello /just' }] }] },
    });
    JUST_FOR_YOU_COMMAND.command({ editor, range: { from: 8, to: 13 } } as never); // "/just"
    const first = body(editor).child(0);
    expect(first.type.name).toBe('justForYou');
    expect(first.textContent).toBe('Hello ');
  });

  it('does not put a box inside a box', () => {
    editor = new Editor({ extensions, content: boxed });
    editor.commands.setTextSelection(14); // inside the boxed paragraph
    JUST_FOR_YOU_COMMAND.command({ editor, range: { from: 14, to: 14 } } as never);
    expect(body(editor).child(1).type.name).toBe('justForYou');
    expect(body(editor).child(1).child(0).type.name).toBe('paragraph');
  });

  it('survives a clipboard round-trip', () => {
    const schema = getSchema(extensions);
    const doc = schema.nodeFromJSON(boxed);
    const container = document.createElement('div');
    container.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content));
    const parsed = DOMParser.fromSchema(schema).parse(container);
    const types: string[] = [];
    parsed.descendants(n => { types.push(n.type.name); });
    expect(types).toContain('justForYou');
  });
});

describe('boxing the marked content', () => {
  const marked = `<p>Intro</p><span>${JUST_FOR_YOU_OPEN}</span><p>Yours</p><span>${JUST_FOR_YOU_CLOSE}</span>`;

  it('is a labeled box on the web', async () => {
    const html = await resolveNewsletterHtml(marked, { mode: 'web' });
    expect(html).toBe(`<p>Intro</p><div class="just-for-you"><p class="just-for-you-label">${JUST_FOR_YOU}</p><p>Yours</p></div>`);
  });

  it('is a labeled box in email, for every send path', () => {
    const html = resolveSubscriberLinks(marked, { subscriberId: 'sub-1', slug: null, newsletterNumber: 7 });
    expect(html).toContain('<table role="presentation"');
    expect(html).toContain(`>${JUST_FOR_YOU}</p><p>Yours</p></td></tr></table>`);
  });
});
