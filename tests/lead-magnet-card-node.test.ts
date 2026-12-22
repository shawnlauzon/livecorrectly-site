// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor, getSchema } from '@tiptap/core';
import { DOMParser, DOMSerializer } from '@tiptap/pm/model';
import { StarterKit } from '@react-email/editor/extensions';
import { composeReactEmail } from '@react-email/editor/core';
import { LeadMagnetCardNode } from '@/app/admin/newsletters/[id]/[number]/lead-magnet-card-node';
import { liquidClipboardContent } from '@/app/admin/newsletters/[id]/[number]/liquid-copy';
import { replaceLeadMagnetCards } from '@/lib/newsletter/lead-magnet-card';

const extensions = [StarterKit.configure({ CodeBlockPrism: false, Link: false }), LeadMagnetCardNode];
const ID = '11111111-1111-4111-8111-111111111111';
const TOKEN = '[[lead-magnet attract-clients|Your "Correct" Guide & more]]';

const doc = (attrs?: Record<string, string | boolean>) => ({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
    { type: 'leadMagnetCard', ...(attrs ? { attrs } : {}) },
    { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
  ],
});
const chosen = doc({ slug: 'attract-clients', title: 'Your "Correct" Guide & more' });

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe('LeadMagnetCardNode', () => {
  it('saves as the token paragraph the send pipeline swaps for the image', async () => {
    editor = new Editor({ extensions, content: chosen });
    const { html } = await composeReactEmail({ editor });

    const sent = replaceLeadMagnetCards(html, ID, 7, 'email');
    expect(sent).not.toContain('[[lead-magnet');
    const img = new window.DOMParser().parseFromString(sent, 'text/html').querySelector('img')!;
    expect(img.getAttribute('src')).toContain(`/api/lead-magnet-image/attract-clients?s=${ID}`);
    expect(img.getAttribute('alt')).toBe('Your "Correct" Guide & more');
  });

  it("saves the reader's own link turned off, and keeps it through copy and paste", async () => {
    const shared = doc({ slug: 'attract-clients', title: 'Guide', personal: false });
    editor = new Editor({ extensions, content: shared });
    const { html } = await composeReactEmail({ editor });
    expect(replaceLeadMagnetCards(html, ID, 7, 'email')).not.toContain('?s=');

    const schema = getSchema(extensions);
    const container = document.createElement('div');
    container.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(shared).content));
    expect(DOMParser.fromSchema(schema).parse(container).child(1).attrs.personal).toBe(false);
  });

  it('saves nothing until a lead magnet is chosen', async () => {
    editor = new Editor({ extensions, content: doc() });
    const { html } = await composeReactEmail({ editor });
    expect(html).not.toContain('[[lead-magnet');
    expect(html).toContain('Before');
    expect(html).toContain('After');
  });

  it('keeps its lead magnet through a clipboard round-trip', () => {
    const schema = getSchema(extensions);
    const node = schema.nodeFromJSON(chosen);
    const container = document.createElement('div');
    container.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(node.content));
    const parsed = DOMParser.fromSchema(schema).parse(container);
    expect(parsed.child(1).type.name).toBe('leadMagnetCard');
    expect(parsed.child(1).attrs).toEqual({ slug: 'attract-clients', title: 'Your "Correct" Guide & more', personal: true });
  });

  it('copies as its token in plain text', () => {
    editor = new Editor({ extensions, content: chosen });
    const { text } = liquidClipboardContent(editor.state.doc.slice(0, editor.state.doc.content.size), editor.schema);
    expect(text).toBe(`Before\n\n${TOKEN}\n\nAfter`);
  });
});
