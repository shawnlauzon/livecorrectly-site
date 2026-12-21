import { describe, it, expect } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import {
  convertInlineLiquidInDoc,
  transformPastedContent,
} from '@/app/admin/newsletters/[id]/[number]/liquid-paste';
import { inlineConditionLabel, inlineTagText } from '@/app/admin/newsletters/[id]/[number]/inline-condition-node';

const text = (t: string, marks?: JSONContent['marks']): JSONContent => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
const p = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content });
const chip = (tagType: string, condition = '') => ({ type: 'inlineCondition', attrs: { tagType, condition } });

describe('if-then tags inside a sentence', () => {
  it('become chips, with the text between them kept as text', () => {
    const doc = { type: 'doc', content: [p(text('A{% if lc_quality_type == "Trusted" %}B{% else %}C{% endif %} D'))] };
    expect(convertInlineLiquidInDoc(doc).content![0].content).toEqual([
      text('A'),
      chip('if', 'lc_quality_type == "Trusted"'),
      text('B'),
      chip('else'),
      text('C'),
      chip('endif'),
      text(' D'),
    ]);
  });

  it('keep the text’s formatting, and convert variables too', () => {
    const bold = [{ type: 'bold' }];
    const doc = { type: 'doc', content: [p(text('{% elsif x == "1" %}Hi {{ first_name }}', bold))] };
    const out = convertInlineLiquidInDoc(doc).content![0].content!;
    expect(out[0]).toEqual(chip('elsif', 'x == "1"'));
    expect(out[1]).toEqual(text('Hi ', bold));
    expect(out[2].type).toBe('variableNode');
  });

  it('convert inside if-then boxes and lists as well', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'bulletList', content: [{ type: 'listItem', content: [p(text('x{% endif %}'))] }] }],
    };
    const item = convertInlineLiquidInDoc(doc).content![0].content![0].content![0].content!;
    expect(item).toEqual([text('x'), chip('endif')]);
  });

  it('on paste, a paragraph holding only a tag still makes an if-then box', () => {
    const { content } = transformPastedContent([
      p(text('{% if x == "1" %}')), p(text('Shown')), p(text('{% endif %}')),
      p(text('Say {% if y == "2" %}yes{% endif %}')),
    ]);
    expect(content[0].type).toBe('conditionalBlock');
    expect(content[1].content).toEqual([text('Say '), chip('if', 'y == "2"'), text('yes'), chip('endif')]);
  });

  it('write back exactly the Liquid they came from', () => {
    expect(inlineTagText({ tagType: 'if', condition: 'x == "1"' })).toBe('{% if x == "1" %}');
    expect(inlineTagText({ tagType: 'elsif', condition: 'x == "1"' })).toBe('{% elsif x == "1" %}');
    expect(inlineTagText({ tagType: 'else', condition: '' })).toBe('{% else %}');
    expect(inlineTagText({ tagType: 'endif', condition: '' })).toBe('{% endif %}');
  });
});

describe('chip labels', () => {
  it('name the field and value the way the if-then boxes do', () => {
    expect(inlineConditionLabel('if', 'lc_quality_type == "Trusted"')).toBe('IF Quality Type = Trusted');
    expect(inlineConditionLabel('elsif', 'strongest_circuit != "None"')).toBe('ELSE IF Strongest Circuit ≠ None');
    expect(inlineConditionLabel('if', 'circuit_list contains "Support"')).toBe('IF Circuits has Support');
    expect(inlineConditionLabel('if', 'missing_piece != ""')).toBe('IF Missing Piece is not empty');
    expect(inlineConditionLabel('else', '')).toBe('ELSE');
    expect(inlineConditionLabel('endif', '')).toBe('END');
  });

  it('show a condition the pickers can’t read as it is', () => {
    const raw = 'career_type == "Classic Builder" and type == "Generator" or type == "Projector"';
    expect(inlineConditionLabel('if', raw)).toBe(`IF ${raw}`);
  });
});
