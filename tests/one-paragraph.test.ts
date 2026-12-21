// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@react-email/editor/extensions';
import { composeReactEmail } from '@react-email/editor/core';
import { joinOneParagraphs, ONE_PARAGRAPH_OPEN, ONE_PARAGRAPH_LINES_OPEN, ONE_PARAGRAPH_CLOSE } from '@/lib/newsletter/one-paragraph';
import { OneParagraphNode } from '@/app/admin/newsletters/[id]/[number]/one-paragraph-node';
import { ConditionalBlockNode, ConditionalBranchNode } from '@/app/admin/newsletters/[id]/[number]/conditional-node';
import { resolveLiquid } from '@/lib/newsletter/resolve';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import { chartWith } from './helpers/chart-with';

const open = `<span>${ONE_PARAGRAPH_OPEN}</span>`;
const close = `<span>${ONE_PARAGRAPH_CLOSE}</span>`;

describe('joinOneParagraphs', () => {
  it('makes the paragraphs between the markers one paragraph, keeping the first one’s styling', () => {
    const html = `<p>Before</p>${open}<p style="margin:0">A.</p>\n  <span>{% if x == "1" %}</span><p style="margin:0">B.</p><span>{% else %}</span><p style="margin:0">C.</p><span>{% endif %}</span><p style="margin:0">D.</p>${close}<p>After</p>`;
    expect(joinOneParagraphs(html)).toBe(
      '<p>Before</p><p style="margin:0">A. <span>{% if x == "1" %}</span> B. <span>{% else %}</span> C. <span>{% endif %}</span> D.</p><p>After</p>');
  });

  it('leaves HTML without the block alone', () => {
    const html = '<p>A</p><p>B</p>';
    expect(joinOneParagraphs(html)).toBe(html);
  });

  it('with line breaks, ends each line in a break, so a hidden line leaves no blank one', () => {
    const html = `<span>${ONE_PARAGRAPH_LINES_OPEN}</span><p>A: 1</p><span>{% if x %}</span><p>B: 2</p><span>{% endif %}</span><p>C: 3</p>${close}`;
    expect(joinOneParagraphs(html)).toBe('<p>A: 1<br> <span>{% if x %}</span> B: 2<br> <span>{% endif %}</span> C: 3</p>');
  });

  it('keeps a heading inside the block as a heading, joining the paragraphs after it', () => {
    const html = `<span>${ONE_PARAGRAPH_LINES_OPEN}</span><h3 style="x">What this is based on</h3><p>A: 1</p><p>B: 2</p>${close}`;
    expect(joinOneParagraphs(html)).toBe('<h3 style="x">What this is based on</h3><p>A: 1<br> B: 2</p>');
  });

  it('handles several blocks', () => {
    const html = `${open}<p>A</p><p>B</p>${close}<p>mid</p>${open}<p>C</p><p>D</p>${close}`;
    expect(joinOneParagraphs(html)).toBe('<p>A B</p><p>mid</p><p>C D</p>');
  });
});

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const branch = (branchType: string, condition: string, text: string) =>
  ({ type: 'conditionalBranch', attrs: { branchType, condition }, content: [para(text)] });

describe('the One paragraph block', () => {
  it('reads as one paragraph, with only the reader’s branch, after the editor saves it', async () => {
    editor = new Editor({
      extensions: [StarterKit.configure({ CodeBlockPrism: false, Link: false }), OneParagraphNode, ConditionalBlockNode, ConditionalBranchNode],
      content: {
        type: 'doc',
        content: [{
          type: 'oneParagraph',
          content: [
            para('You lead.'),
            { type: 'conditionalBlock', content: [branch('if', 'career_type == "Nobody"', 'Hidden.'), branch('else', '', 'Shown.')] },
            para('When you talk, people notice,'),
            { type: 'conditionalBlock', content: [branch('if', 'career_type != "Nobody"', 'and they listen.')] },
          ],
        }],
      },
    });
    const html = joinOneParagraphs((await composeReactEmail({ editor })).html);
    const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
    const chart = parseChartForEmail(chartWith({}), null);
    const out = await resolveLiquid(body, { chart });
    const paragraphs = [...out.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    expect(paragraphs.filter(Boolean)).toEqual(['You lead. Shown. When you talk, people notice, and they listen.']);
    expect(out).not.toContain('one-paragraph');
    expect(out).not.toContain('Just for you');
  });
});

describe('the One paragraph block joined with line breaks', () => {
  it('reads as lines of one paragraph, skipping the hidden ones', async () => {
    editor = new Editor({
      extensions: [StarterKit.configure({ CodeBlockPrism: false, Link: false }), OneParagraphNode, ConditionalBlockNode, ConditionalBranchNode],
      content: {
        type: 'doc',
        content: [{
          type: 'oneParagraph',
          attrs: { joinWith: 'line' },
          content: [
            para('Career type: X'),
            { type: 'conditionalBlock', content: [branch('if', 'career_type == "Nobody"', 'Hidden: 1')] },
            para('Definition: Y'),
          ],
        }],
      },
    });
    const html = joinOneParagraphs((await composeReactEmail({ editor })).html);
    const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
    const out = await resolveLiquid(body, { chart: parseChartForEmail(chartWith({}), null) });
    const paragraphs = [...out.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<br\s*\/?>/g, '|').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    expect(paragraphs.filter(Boolean)).toEqual(['Career type: X| Definition: Y']);
  });
});
