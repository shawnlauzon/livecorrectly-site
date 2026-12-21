/**
 * How the newsletter editor's field pickers (variables and if-thens) group
 * and search their fields. Every field either picker shows belongs to exactly
 * one group (tests/field-groups.test.ts fails otherwise), so add a new field's
 * key here when adding it to EMAIL_FIELDS or LIST_FIELDS.
 */

export interface FieldGroup {
  label: string;
  keys: readonly string[];
}

export const FIELD_GROUPS: readonly FieldGroup[] = [
  { label: 'Person', keys: ['first_name', 'last_name', 'email'] },
  {
    label: 'Type and decisions',
    keys: [
      'career_type', 'career_type_short', 'type', 'strategy', 'inner_authority', 'inner_authority_description', 'authority_short',
      'decision_making_strategy', 'signature_theme', 'signature_theme_adjective', 'not_self_theme',
      'not_self_theme_adjective',
    ],
  },
  {
    label: 'Qualities',
    keys: ['quality_conscious_name', 'quality_conscious', 'quality_unconscious_name', 'quality_unconscious', 'qualities'],
  },
  {
    label: 'Shadows',
    keys: [
      'top_shadow', 'top_shadow_description', 'top_shadow_verb', 'top_shadow_function', 'shadows', 'top_shadows',
      'top_shadow_in', 'missing_piece', 'missing_piece_split',
    ],
  },
  {
    label: 'Channels and Throat',
    keys: [
      'definition', 'definition_type', 'strength', 'strength_names', 'throat_connection', 'motor_to_throat',
      'strength_theme', 'throat_voice', 'throat_voices', 'conscious_mercury_trait', 'conscious_mercury_gate',
    ],
  },
  {
    label: 'Timing',
    keys: [
      'nearest_milestone', 'nearest_milestone_timing', 'time_to_nearest_milestone', 'time_to_next_milestone_approx', 'yearly_cycle',
      'time_from_birthday', 'age_group',
    ],
  },
  {
    label: 'Attract clients',
    keys: [
      'lc_quality_type', 'lc_circuit_type', 'lc_voice', 'lc_communication_type', 'conscious_mercury_circuit', 'strongest_circuit', 'circuits',
      'circuit', 'other_circuit',
    ],
  },
];

interface Field {
  key: string;
  label: string;
}

/** The fields under their groups, in group order; a group with none of the fields is left out. */
export function groupFields<T extends Field>(fields: T[]): { label: string; fields: T[] }[] {
  const byKey = new Map(fields.map(f => [f.key, f]));
  return FIELD_GROUPS
    .map(g => ({ label: g.label, fields: g.keys.flatMap(k => byKey.get(k) ?? []) }))
    .filter(g => g.fields.length > 0);
}

/**
 * The fields matching a search, best first: labels starting with it, then
 * labels with a word starting with it, then labels containing it anywhere;
 * within each, the shortest label first (so "t" finds Type before Top Shadow).
 */
export function rankFields<T extends Field>(fields: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tier = (label: string) => {
    const l = label.toLowerCase();
    if (l.startsWith(q)) return 0;
    if (l.split(/[^a-z0-9]+/).some(word => word.startsWith(q))) return 1;
    if (l.includes(q)) return 2;
    return -1;
  };
  return fields
    .map((field, index) => ({ field, index, tier: tier(field.label) }))
    .filter(m => m.tier >= 0)
    .sort((a, b) => a.tier - b.tier || a.field.label.length - b.field.label.length || a.index - b.index)
    .map(m => m.field);
}
