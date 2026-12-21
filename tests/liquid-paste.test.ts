import { describe, it, expect } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import {
  parseVariableTag,
  convertVariablesInText,
  transformPastedContent,
} from '@/app/admin/newsletters/[id]/[number]/liquid-paste';

const p = (text: string): JSONContent => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const variable = (variableId: string, def = '', capitalize = false, marks?: JSONContent['marks'], lowercase = false): JSONContent => ({
  type: 'variableNode',
  attrs: { variableId, default: def, capitalize, lowercase },
  ...(marks ? { marks } : {}),
});

const chip = (tagType: string, condition = '') => ({ type: 'inlineCondition', attrs: { tagType, condition } });
const chipLine = (...content: object[]) => ({ type: 'paragraph', content });

describe('parseVariableTag', () => {
  it('parses a bare name', () => {
    expect(parseVariableTag('first_name')).toEqual({ variableId: 'first_name', default: '', capitalize: false, lowercase: false });
  });

  it('ignores surrounding whitespace', () => {
    expect(parseVariableTag('  first_name  ')).toEqual({ variableId: 'first_name', default: '', capitalize: false, lowercase: false });
  });

  it('parses a single-quoted default', () => {
    expect(parseVariableTag("first_name | default: 'there'")).toEqual({ variableId: 'first_name', default: 'there', capitalize: false, lowercase: false });
  });

  it('parses a double-quoted default', () => {
    expect(parseVariableTag('first_name | default: "there"')).toEqual({ variableId: 'first_name', default: 'there', capitalize: false, lowercase: false });
  });

  it('parses capitalize', () => {
    expect(parseVariableTag('decision_making_strategy | capitalize')).toEqual({ variableId: 'decision_making_strategy', default: '', capitalize: true, lowercase: false });
  });

  it('parses default and capitalize together with loose spacing', () => {
    expect(parseVariableTag("first_name|default:'friend'|capitalize")).toEqual({ variableId: 'first_name', default: 'friend', capitalize: true, lowercase: false });
  });

  it('parses downcase as lowercase', () => {
    expect(parseVariableTag("first_name | default: 'There' | downcase")).toEqual({ variableId: 'first_name', default: 'There', capitalize: false, lowercase: true });
  });

  it('returns null when both capitalize and downcase are used', () => {
    expect(parseVariableTag('first_name | capitalize | downcase')).toBeNull();
  });

  it('returns null for a filter the node cannot represent', () => {
    expect(parseVariableTag('first_name | upcase')).toBeNull();
  });

  it('returns null for an empty tag', () => {
    expect(parseVariableTag('   ')).toBeNull();
  });
});

describe('convertVariablesInText', () => {
  it('splits text around a variable, keeping marks on the text and the variable', () => {
    const bold = [{ type: 'bold' }];
    expect(convertVariablesInText({ type: 'text', text: 'Hey {{ first_name }},', marks: bold })).toEqual([
      { type: 'text', text: 'Hey ', marks: bold },
      variable('first_name', '', false, bold),
      { type: 'text', text: ',', marks: bold },
    ]);
  });

  it('drops the code mark from variables (claude.ai wraps them in <code>) but keeps others', () => {
    expect(convertVariablesInText({ type: 'text', text: '{{ top_shadow }}', marks: [{ type: 'code' }, { type: 'italic' }] })).toEqual([
      variable('top_shadow', '', false, [{ type: 'italic' }]),
    ]);
    expect(convertVariablesInText({ type: 'text', text: '{{ top_shadow }}', marks: [{ type: 'code' }] })).toEqual([
      variable('top_shadow'),
    ]);
  });

  it('converts multiple variables', () => {
    expect(convertVariablesInText({ type: 'text', text: '{{first_name}} {{ last_name }}' })).toEqual([
      variable('first_name'),
      { type: 'text', text: ' ' },
      variable('last_name'),
    ]);
  });

  it('leaves text without tags unchanged', () => {
    const node = { type: 'text', text: 'Nothing here' };
    expect(convertVariablesInText(node)).toEqual([node]);
  });

  it('leaves unrepresentable tags as text', () => {
    const node = { type: 'text', text: 'Hi {{ first_name | upcase }}' };
    expect(convertVariablesInText(node)).toEqual([node]);
  });
});

describe('transformPastedContent', () => {
  it('converts a variable-only paste without changing structure', () => {
    const result = transformPastedContent([p('Hey {{ first_name }},')]);
    expect(result.structureChanged).toBe(false);
    expect(result.content).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'Hey ' }, variable('first_name'), { type: 'text', text: ',' }] },
    ]);
  });

  it('converts variables in top-level inline text (paste without a block wrapper)', () => {
    const bold = [{ type: 'bold' }];
    const result = transformPastedContent([
      { type: 'text', text: '{{ top_shadow }}', marks: bold },
      { type: 'text', text: ' — {{ top_shadow_description }}.' },
    ]);
    expect(result.structureChanged).toBe(false);
    expect(result.content).toEqual([
      variable('top_shadow', '', false, bold),
      { type: 'text', text: ' — ' },
      variable('top_shadow_description'),
      { type: 'text', text: '.' },
    ]);
  });

  it('builds a conditional block from if/else/endif paragraphs', () => {
    const result = transformPastedContent([
      p('{% if career_type == "Builder" %}'),
      p('Builder text'),
      p('{% else %}'),
      p('Other text'),
      p('{% endif %}'),
    ]);
    expect(result.structureChanged).toBe(true);
    expect(result.content).toEqual([
      {
        type: 'conditionalBlock',
        content: [
          { type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'career_type == "Builder"' }, content: [p('Builder text')] },
          { type: 'conditionalBranch', attrs: { branchType: 'else', condition: '' }, content: [p('Other text')] },
        ],
      },
    ]);
  });

  it('builds if/elsif/else branches and keeps surrounding blocks', () => {
    const result = transformPastedContent([
      p('Before'),
      p('{% if type == "Projector" %}'),
      p('A'),
      p('{% elsif type == "Reflector" %}'),
      p('B'),
      p('{% else %}'),
      p('C'),
      p('{% endif %}'),
      p('After'),
    ]);
    expect(result.content).toEqual([
      p('Before'),
      {
        type: 'conditionalBlock',
        content: [
          { type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'type == "Projector"' }, content: [p('A')] },
          { type: 'conditionalBranch', attrs: { branchType: 'elsif', condition: 'type == "Reflector"' }, content: [p('B')] },
          { type: 'conditionalBranch', attrs: { branchType: 'else', condition: '' }, content: [p('C')] },
        ],
      },
      p('After'),
    ]);
  });

  it('gives an empty branch an empty paragraph', () => {
    const result = transformPastedContent([p('{% if isBuilder %}'), p('{% endif %}')]);
    expect(result.content).toEqual([
      {
        type: 'conditionalBlock',
        content: [{ type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'isBuilder' }, content: [{ type: 'paragraph' }] }],
      },
    ]);
  });

  it('supports nested conditionals', () => {
    const result = transformPastedContent([
      p('{% if isBuilder %}'),
      p('{% if isEmotional %}'),
      p('Inner'),
      p('{% endif %}'),
      p('{% endif %}'),
    ]);
    expect(result.content).toEqual([
      {
        type: 'conditionalBlock',
        content: [{
          type: 'conditionalBranch',
          attrs: { branchType: 'if', condition: 'isBuilder' },
          content: [{
            type: 'conditionalBlock',
            content: [{ type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'isEmotional' }, content: [p('Inner')] }],
          }],
        }],
      },
    ]);
  });

  it('leaves an unclosed if as a paragraph, the tag shown as a chip', () => {
    const result = transformPastedContent([p('{% if isBuilder %}'), p('Text')]);
    expect(result.structureChanged).toBe(false);
    expect(result.content).toEqual([chipLine(chip('if', 'isBuilder')), p('Text')]);
  });

  it('leaves stray else/endif tags as paragraphs, shown as chips', () => {
    const blocks = [p('{% else %}'), p('Text'), p('{% endif %}')];
    expect(transformPastedContent(blocks).content).toEqual([chipLine(chip('else')), p('Text'), chipLine(chip('endif'))]);
  });

  it('closes an outer block but keeps an unclosed outer if as a chip', () => {
    const result = transformPastedContent([
      p('{% if isBuilder %}'),
      p('{% if isEmotional %}'),
      p('Inner'),
      p('{% endif %}'),
    ]);
    expect(result.content).toEqual([
      chipLine(chip('if', 'isBuilder')),
      {
        type: 'conditionalBlock',
        content: [{ type: 'conditionalBranch', attrs: { branchType: 'if', condition: 'isEmotional' }, content: [p('Inner')] }],
      },
    ]);
  });

  it('turns inline conditional tags into chips', () => {
    const blocks = [p('You are {% if isBuilder %}a builder{% endif %}.')];
    expect(transformPastedContent(blocks).content).toEqual([{
      type: 'paragraph',
      content: [{ type: 'text', text: 'You are ' }, chip('if', 'isBuilder'), { type: 'text', text: 'a builder' }, chip('endif'), { type: 'text', text: '.' }],
    }]);
  });

  it('converts variables inside conditional branches', () => {
    const result = transformPastedContent([
      p('{% if isBuilder %}'),
      p('Hi {{ first_name }}'),
      p('{% endif %}'),
    ]);
    expect(result.content).toEqual([
      {
        type: 'conditionalBlock',
        content: [{
          type: 'conditionalBranch',
          attrs: { branchType: 'if', condition: 'isBuilder' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi ' }, variable('first_name')] }],
        }],
      },
    ]);
  });
});

describe('pasting into a One paragraph or Just for you block', () => {
  it.each(['oneParagraph', 'justForYou'])('turns tag paragraphs inside a %s block into if-then boxes', type => {
    const result = transformPastedContent([{
      type,
      content: [p('Start.'), p('{% if isBuilder %}'), p('Built.'), p('{% endif %}')],
    }]);
    expect(result.structureChanged).toBe(true);
    expect(result.content[0].content!.map(n => n.type)).toEqual(['paragraph', 'conditionalBlock']);
  });
});

describe('pasting [[one-paragraph]] marker lines', () => {
  it('makes a One paragraph block of what is between them, with its if-then boxes', () => {
    const result = transformPastedContent([
      p('Before'),
      p('[[one-paragraph]]'),
      p('Start.'),
      p('{% if isBuilder %}'), p('Built.'), p('{% endif %}'),
      p('[[/one-paragraph]]'),
      p('After'),
    ]);
    expect(result.structureChanged).toBe(true);
    expect(result.content.map(n => n.type)).toEqual(['paragraph', 'oneParagraph', 'paragraph']);
    expect(result.content[1].content!.map(n => n.type)).toEqual(['paragraph', 'conditionalBlock']);
  });

  it('leaves an unclosed marker as text', () => {
    const blocks = [p('[[one-paragraph]]'), p('Start.')];
    expect(transformPastedContent(blocks).content).toEqual(blocks);
  });
});

it('pasting a [[one-paragraph lines]] marker makes a block joined with line breaks', () => {
  const result = transformPastedContent([p('[[one-paragraph lines]]'), p('A: 1'), p('B: 2'), p('[[/one-paragraph]]')]);
  expect(result.content).toEqual([{ type: 'oneParagraph', attrs: { joinWith: 'line' }, content: [p('A: 1'), p('B: 2')] }]);
});

it('turns tag paragraphs into if-then boxes at any depth (e.g. inside a section inside a list item)', () => {
  const result = transformPastedContent([{
    type: 'section',
    content: [{ type: 'oneParagraph', content: [p('{% if isBuilder %}'), p('Built.'), p('{% endif %}')] }, p('{% if x == "1" %}'), p('Y'), p('{% endif %}')],
  }]);
  expect(result.structureChanged).toBe(true);
  const section = result.content[0];
  expect(section.content!.map(n => n.type)).toEqual(['oneParagraph', 'conditionalBlock']);
  expect(section.content![0].content!.map(n => n.type)).toEqual(['conditionalBlock']);
});
