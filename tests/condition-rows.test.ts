import { describe, it, expect } from 'vitest';
import { parseConditionRows, composeConditionRows, anyValueFits } from '@/lib/newsletter/condition-syntax';

describe('parseConditionRows', () => {
  it('reads a single condition as one row', () => {
    expect(parseConditionRows('career_type == "Advisor"')).toEqual({ join: 'and', rows: ['career_type == "Advisor"'] });
  });

  it('keeps an (any) value as one row', () => {
    const builder = 'career_type == "Classic Builder" or career_type == "Express Builder"';
    expect(parseConditionRows(builder)).toEqual({ join: 'and', rows: [builder] });
  });

  it('reads conditions joined with and', () => {
    expect(parseConditionRows('career_type != "Initiator" and career_type != "Evaluator"'))
      .toEqual({ join: 'and', rows: ['career_type != "Initiator"', 'career_type != "Evaluator"'] });
  });

  it('reads conditions joined with or, of any kind', () => {
    expect(parseConditionRows('quality_conscious == "5" or not qualities contains "Leader" or newsletter_7.opened'))
      .toEqual({ join: 'or', rows: ['quality_conscious == "5"', 'not qualities contains "Leader"', 'newsletter_7.opened'] });
  });

  it('keeps an (any) expansion inside an or as one row', () => {
    expect(parseConditionRows('career_type == "Classic Builder" or career_type == "Express Builder" or type == "Projector"'))
      .toEqual({ join: 'or', rows: ['career_type == "Classic Builder" or career_type == "Express Builder"', 'type == "Projector"'] });
  });

  it('never splits inside a quoted value', () => {
    expect(parseConditionRows('lc_quality_word == "rock and roll" and type == "Projector"'))
      .toEqual({ join: 'and', rows: ['lc_quality_word == "rock and roll"', 'type == "Projector"'] });
  });

  it('can’t read a mix of and and or (Liquid reads it right to left)', () => {
    expect(parseConditionRows('type == "Projector" and career_type == "Advisor" or type == "Reflector"')).toBeNull();
  });

  it('can’t read a row the pickers can’t', () => {
    expect(parseConditionRows('type == "Projector" and foo > bar')).toBeNull();
  });
});

describe('composeConditionRows', () => {
  it('joins rows with the box’s join', () => {
    expect(composeConditionRows('or', ['a == "1"', 'b == "2"'])).toBe('a == "1" or b == "2"');
    expect(composeConditionRows('and', ['a == "1"'])).toBe('a == "1"');
  });

  it('round-trips', () => {
    const c = 'career_type != "Initiator" and career_type != "Evaluator" and not qualities contains "Leader"';
    const { join, rows } = parseConditionRows(c)!;
    expect(composeConditionRows(join, rows)).toBe(c);
  });
});

describe('anyValueFits', () => {
  it('allows an (any) value only where its own join matches the box’s', () => {
    expect(anyValueFits('Builder (any)', '==', 'or')).toBe(true);
    expect(anyValueFits('Builder (any)', '==', 'and')).toBe(false);
    expect(anyValueFits('Builder (any)', '!=', 'and')).toBe(true);
    expect(anyValueFits('Builder (any)', '!=', 'or')).toBe(false);
    expect(anyValueFits('Advisor', '==', 'and')).toBe(true);
  });
});

describe('inline chip labels for joined conditions', () => {
  it('names each condition, joined with AND / OR', async () => {
    const { inlineConditionLabel } = await import('@/app/admin/newsletters/[id]/[number]/inline-condition-node');
    expect(inlineConditionLabel('if', 'career_type != "Initiator" and career_type != "Evaluator"'))
      .toBe('IF Career Type ≠ Initiator AND Career Type ≠ Evaluator');
    expect(inlineConditionLabel('elsif', 'career_type == "Classic Builder" or career_type == "Express Builder" or type == "Projector"'))
      .toBe('ELSE IF Career Type = Builder (any) OR Type = Projector');
  });
});
