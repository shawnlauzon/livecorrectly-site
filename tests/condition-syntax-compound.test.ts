import { describe, it, expect } from 'vitest';
import { parseCondition } from '@/lib/newsletter/condition-syntax';

describe('a condition joining two tests the pickers can’t show', () => {
  it.each([
    'career_type == "Classic Builder" or type == "Projector"',
    'mode == "web" and career_type == "Advisor"',
    'shadows contains "A" or shadows contains "B"',
  ])('is unreadable, never misread: %s', condition => {
    expect(parseCondition(condition)).toBeNull();
  });

  it('a value may still hold "or" in its words', () => {
    expect(parseCondition('lc_quality_word == "rock or jazz"')).toEqual(
      { type: 'chart', field: 'lc_quality_word', op: '==', value: 'rock or jazz' });
  });
});
