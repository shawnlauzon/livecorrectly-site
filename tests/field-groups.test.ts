import { describe, it, expect } from 'vitest';
import { FIELD_GROUPS, groupFields, rankFields } from '@/lib/newsletter/field-groups';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';
import { LIST_FIELDS } from '@/lib/newsletter/condition-syntax';

/** Every field either picker can show. */
const ALL_KEYS = [...EMAIL_FIELDS.map(f => f.key), 'shadows', 'qualities', ...Object.keys(LIST_FIELDS)];

describe('FIELD_GROUPS', () => {
  it('puts every field in exactly one group', () => {
    const grouped = FIELD_GROUPS.flatMap(g => g.keys);
    for (const key of ALL_KEYS) expect(grouped.filter(k => k === key), key).toHaveLength(1);
  });

  it('names only fields that exist', () => {
    for (const key of FIELD_GROUPS.flatMap(g => g.keys)) expect(ALL_KEYS, key).toContain(key);
  });

  it('has the groups in the agreed order', () => {
    expect(FIELD_GROUPS.map(g => g.label)).toEqual([
      'Person', 'Type and decisions', 'Qualities', 'Shadows', 'Channels and Throat', 'Timing', 'Attract clients',
    ]);
  });
});

describe('groupFields', () => {
  it('keeps group order and the group’s field order, dropping empty groups', () => {
    const fields = [
      { key: 'age_group', label: 'Age Group' },
      { key: 'last_name', label: 'Last Name' },
      { key: 'first_name', label: 'First Name' },
    ];
    expect(groupFields(fields)).toEqual([
      { label: 'Person', fields: [fields[2], fields[1]] },
      { label: 'Timing', fields: [fields[0]] },
    ]);
  });
});

describe('rankFields', () => {
  const keys = (query: string) => rankFields(EMAIL_FIELDS, query).map(f => f.key);

  it('puts the shortest label starting with the text first', () => {
    expect(keys('t')[0]).toBe('type');
    expect(keys('to')[0]).toBe('top_shadow');
    expect(keys('TY')[0]).toBe('type');
  });

  it('then labels with a word starting with it, then labels containing it', () => {
    const shadow = keys('shadow');
    expect(shadow.slice(0, 2)).toEqual(['top_shadow', 'top_shadows']);
    for (const key of shadow) {
      expect(EMAIL_FIELDS.find(f => f.key === key)!.label.toLowerCase()).toContain('shadow');
    }
    // "ame" is only inside words: First Name, Last Name
    expect(keys('ame')).toEqual(['last_name', 'first_name']);
  });

  it('finds nothing for an empty search or no match', () => {
    expect(keys('')).toEqual([]);
    expect(keys('zzz')).toEqual([]);
  });
});
