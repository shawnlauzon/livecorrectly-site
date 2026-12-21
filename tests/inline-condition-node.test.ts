// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { Slice } from '@tiptap/pm/model';
import { StarterKit } from '@react-email/editor/extensions';
import { composeReactEmail } from '@react-email/editor/core';
import { InlineConditionNode } from '@/app/admin/newsletters/[id]/[number]/inline-condition-node';
import { liquidClipboardContent } from '@/app/admin/newsletters/[id]/[number]/liquid-copy';
import { convertInlineLiquidInDoc } from '@/app/admin/newsletters/[id]/[number]/liquid-paste';
import { resolveLiquid } from '@/lib/newsletter/resolve';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import { chartWith } from './helpers/chart-with';

const extensions = [StarterKit.configure({ CodeBlockPrism: false, Link: false }), InlineConditionNode];
const sentence = 'Hi.{% if career_type == "Initiator" %} Start.{% elsif nearest_milestone_months < 6 %} Soon.{% else %} Wait.{% endif %} Bye.';
const doc = convertInlineLiquidInDoc({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: sentence }] }] });

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe('inline if-then chips', () => {
  it('show as chips in the editor', () => {
    editor = new Editor({ extensions, content: doc });
    const chips = [...editor.view.dom.querySelectorAll('[data-inline-condition]')].map(c => c.textContent);
    expect(chips).toEqual(['IF Career Type = Initiator', 'ELSE IF Time to Nearest Milestone < 6 months', 'ELSE', 'END']);
  });

  it('save as Liquid that reads the same for the reader as the text did', async () => {
    editor = new Editor({ extensions, content: doc });
    const { html } = await composeReactEmail({ editor });
    const chart = parseChartForEmail(chartWith({}), null);
    const strip = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
    const fromChips = strip(await resolveLiquid(body, { chart }));
    const fromText = strip(await resolveLiquid(`<p>${sentence}</p>`, { chart }));
    expect(fromChips).toContain('Hi.');
    expect(fromChips).toBe(fromText);
  });

  it('copy as the Liquid tags they stand for', () => {
    editor = new Editor({ extensions, content: doc });
    const { state } = editor;
    const slice = new Slice(state.doc.content, 0, 0);
    expect(liquidClipboardContent(slice, state.schema).text).toContain(sentence);
  });
});
