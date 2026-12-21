import { describe, it, expect } from 'vitest';
import { composeCondition, LIST_FIELDS, parseCondition } from '../lib/newsletter/condition-syntax';
import { EMAIL_FIELDS, SHADOW_NAMES } from '../lib/newsletter/email-fields';
import { AGE_GROUPS, CIRCUIT_NAMES } from '../lib/hd-chart/client-facts';

const roundTrips = (field: string, op: string, value: string) => {
  const condition = composeCondition(field, op, value);
  expect(parseCondition(condition)).toEqual({ type: 'chart', field, op, value });
  expect(composeCondition(field, op, value)).toBe(condition);
};

describe('attract-clients editor fields', () => {
  it('offers the new list fields, which round-trip for every value', () => {
    const cases: Array<[string, readonly string[]]> = [
      ['circuit', CIRCUIT_NAMES],
      ['other_circuit', CIRCUIT_NAMES],
      ['top_shadow_in', SHADOW_NAMES],
    ];
    for (const [field, values] of cases) {
      expect(Object.keys(LIST_FIELDS[field].operators)).toEqual(['has', "doesn't have"]);
      for (const op of Object.keys(LIST_FIELDS[field].operators)) {
        for (const value of values) roundTrips(field, op, value);
      }
    }
  });

  it('tests the right lists', () => {
    expect(composeCondition('circuit', 'has', 'Support')).toBe('circuit_list contains "Support"');
    expect(composeCondition('other_circuit', "doesn't have", 'Empowerment')).toBe('not other_circuit_list contains "Empowerment"');
    expect(composeCondition('top_shadow_in', 'has', 'Overcompensating')).toBe('top_shadow_list contains "Overcompensating"');
  });

  it('offers the new single-value fields with their values', () => {
    const values = (key: string) => EMAIL_FIELDS.find(f => f.key === key)?.values;
    expect(values('lc_quality_word')).toEqual(['Trusted', 'Public', 'Wise', 'Expert']);
    expect(values('strongest_circuit')).toEqual([...CIRCUIT_NAMES, 'None']);
    expect(values('conscious_mercury_circuit')).toEqual([...CIRCUIT_NAMES]);
    expect(values('lc_communication_style')).toBeUndefined();
    expect(values('missing_piece_split')).toEqual(['simple', 'wide', 'very wide']);
    expect(values('age_group')).toEqual([...AGE_GROUPS]);
    roundTrips('strongest_circuit', '==', 'Support');
    roundTrips('missing_piece', '!=', '');
  });

  it('offers the new text variables', () => {
    const keys = EMAIL_FIELDS.map(f => f.key);
    for (const key of ['lc_attract_clients_title', 'circuits', 'top_shadows', 'missing_piece', 'strength_names', 'definition_type', 'conscious_mercury_gate']) {
      expect(keys).toContain(key);
    }
  });

  it('never gives a list field the same key as a field', () => {
    const keys = new Set(EMAIL_FIELDS.map(f => f.key));
    for (const key of Object.keys(LIST_FIELDS)) expect(keys.has(key)).toBe(false);
  });
});
