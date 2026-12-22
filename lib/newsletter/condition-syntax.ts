/**
 * Liquid condition syntax for the newsletter editor's Conditional node.
 *
 * Pure parse/compose helpers (no React/TipTap) so they can be unit tested.
 * Condition kinds (the editor groups engagement + mode under "Newsletter"):
 * - chart field:  career_type == "Initiator"
 *                 shadows contains "Overcompensating"  /  not shadows contains "…"
 *                 defined_functions contains "Willpower"  (list fields, see LIST_FIELDS)
 * - engagement:   newsletter_7.opened  /  newsletter_7.opened == false
 * - mode:         mode == "web"  (web vs email rendering context)
 * - personalized: personalized == "yes"  (written for a known reader: every
 *                 email; on the web, only when the site knows the reader)
 */

import { bridgeShadowVariants } from '@/lib/hd-chart/constants';

/** Single dropdown option standing in for every bridge-shadow variant of top_shadow. */
export const SOMETHING_MISSING = 'Something missing';

/**
 * Compound "any" values expand to `field == "A" or field == "B"` in Liquid.
 * To the author they're just another value in the dropdown.
 */
export const ANY_VALUES: Record<string, { field: string; members: string[] }> = {
  'Builder (any)': { field: 'career_type', members: ['Classic Builder', 'Express Builder'] },
  'Generator (any)': { field: 'type', members: ['Generator', 'Manifesting Generator'] },
  [SOMETHING_MISSING]: { field: 'top_shadow', members: Object.values(bridgeShadowVariants).map(v => v.name) },
};

/**
 * List fields are editor fields whose operator picks which list variable in the
 * Liquid context (buildLiquidContext) is tested, and whether the test is negated:
 * `has defined` + "Willpower" → `defined_functions contains "Willpower"`. They
 * aren't Liquid variables themselves. Each operator is one dropdown choice.
 */
export interface ListFieldOperator {
  variable: string;
  negated: boolean;
}
export interface ListField {
  label: string;
  operators: Record<string, ListFieldOperator>;
}

export const LIST_FIELDS: Record<string, ListField> = {
  definition: {
    label: 'Definition',
    operators: {
      'has defined': { variable: 'defined_functions', negated: false },
      'has undefined': { variable: 'undefined_functions', negated: false },
      'has open': { variable: 'open_functions', negated: false },
    },
  },
  strength: {
    label: 'Strength',
    operators: {
      'has, consciously': { variable: 'conscious_strengths', negated: false },
      'has, unconsciously': { variable: 'unconscious_strengths', negated: false },
      has: { variable: 'strengths', negated: false },
      "doesn't have": { variable: 'strengths', negated: true },
    },
  },
  throat_connection: {
    label: 'Communication & Action connected to',
    operators: {
      'connected, consciously': { variable: 'conscious_throat_connections', negated: false },
      'connected, unconsciously': { variable: 'unconscious_throat_connections', negated: false },
      connected: { variable: 'throat_connections', negated: false },
      'not connected': { variable: 'throat_connections', negated: true },
    },
  },
  motor_to_throat: {
    label: 'Motor connected to Throat',
    operators: {
      has: { variable: 'motors_to_throat', negated: false },
      "doesn't have": { variable: 'motors_to_throat', negated: true },
    },
  },
  strength_theme: {
    label: 'Strength themes',
    operators: {
      has: { variable: 'strength_themes', negated: false },
      "doesn't have": { variable: 'strength_themes', negated: true },
    },
  },
  throat_voice: {
    label: 'Throat voice',
    operators: {
      'has voice': { variable: 'throat_voice_list', negated: false },
      "doesn't have voice": { variable: 'throat_voice_list', negated: true },
    },
  },
  // "How you're designed to attract clients" (lib/hd-chart/client-facts.ts)
  circuit: {
    label: 'Circuits',
    operators: {
      has: { variable: 'circuit_list', negated: false },
      "doesn't have": { variable: 'circuit_list', negated: true },
    },
  },
  other_circuit: {
    label: 'Other Circuits',
    operators: {
      has: { variable: 'other_circuit_list', negated: false },
      "doesn't have": { variable: 'other_circuit_list', negated: true },
    },
  },
  top_shadow_in: {
    label: 'Top Shadows',
    operators: {
      has: { variable: 'top_shadow_list', negated: false },
      "doesn't have": { variable: 'top_shadow_list', negated: true },
    },
  },
};

export const DEFINITION_FIELD = 'definition';
export const DEFINITION_OPERATORS = Object.keys(LIST_FIELDS[DEFINITION_FIELD].operators);

/**
 * Duration fields are compared with < or > against an amount in days, months
 * or years. The editor shows the field (Time to Nearest Milestone) with a
 * value like "6 months"; the condition tests a number variable in that unit:
 * `nearest_milestone_months < 6`. Each maps to its variables' prefix.
 */
const DURATION_FIELDS: Record<string, string> = {
  time_to_nearest_milestone: 'nearest_milestone',
};
export const DURATION_OPERATORS = ['<', '>'] as const;
export const DURATION_UNITS = ['days', 'months', 'years'] as const;
export type DurationUnit = typeof DURATION_UNITS[number];

export function isDurationField(field: string): boolean {
  return field in DURATION_FIELDS;
}

/** "6 months" → { amount: 6, unit: 'months' }; null when it isn't a whole amount and a unit. */
export function parseDuration(value: string): { amount: number; unit: DurationUnit } | null {
  const match = value.trim().match(/^(\d+)\s+(days|months|years)$/);
  return match ? { amount: Number(match[1]), unit: match[2] as DurationUnit } : null;
}

/** Engagement properties available for newsletter conditionals. */
export const NEWSLETTER_ENGAGEMENT_PROPERTIES = ['delivered', 'opened', 'clicked'] as const;
export type NewsletterEngagementProperty = typeof NEWSLETTER_ENGAGEMENT_PROPERTIES[number];

/** Fields in the Newsletter condition's "field" dropdown. */
export const NEWSLETTER_FIELDS = [
  { key: 'issue', label: 'Issue' },
  { key: 'mode', label: 'Mode' },
  { key: 'personalized', label: 'Personalized' },
] as const;

/** Rendering contexts for the `mode` condition. */
export const MODE_VALUES = ['web', 'email'] as const;

/**
 * Values of `personalized` (buildLiquidContext(), resolveLiquid()): "yes" for
 * a known reader (every email; the web when the site knows who's reading),
 * "no" for the example version the web shows everyone else.
 */
export const PERSONALIZED_VALUES = ['yes', 'no'] as const;

/** Parsed newsletter condition: newsletter_7.opened or newsletter_7.opened == false */
export interface ParsedNewsletterCondition {
  type: 'newsletter';
  number: number;
  property: string; // e.g. 'opened'
  negated: boolean; // true → "IS NOT" (== false in Liquid)
}

/** Parsed chart field condition: career_type == "Builder" or shadows contains "Losing focus" */
export interface ParsedChartCondition {
  type: 'chart';
  field: string;
  op: string;
  value: string;
}

/** Parsed rendering-mode condition: mode == "web" */
export interface ParsedModeCondition {
  type: 'mode';
  op: string;
  value: string;
}

/** Parsed personalized condition: personalized == "yes" */
export interface ParsedPersonalizedCondition {
  type: 'personalized';
  op: string;
  value: string;
}

export type ParsedCondition =
  | ParsedChartCondition
  | ParsedNewsletterCondition
  | ParsedModeCondition
  | ParsedPersonalizedCondition;

/**
 * Parse a Liquid condition string into structured parts.
 * Returns null for conditions the editor UI can't represent.
 */
export function parseCondition(condition: string): ParsedCondition | null {
  // Try newsletter engagement format:
  //   newsletter_7.opened          → IS (truthy)
  //   newsletter_7.opened == false → IS NOT (negated)
  const nlMatch = condition.match(/^newsletter_(\d+)\.(delivered|opened|clicked)(\s*==\s*false)?$/);
  if (nlMatch) {
    return {
      type: 'newsletter',
      number: parseInt(nlMatch[1], 10),
      property: nlMatch[2],
      negated: !!nlMatch[3],
    };
  }

  // Rendering mode: `mode == "web"` / `mode != "email"`
  const modeMatch = condition.match(/^mode\s*(==|!=)\s*"([^"]*)"$/);
  if (modeMatch) {
    return { type: 'mode', op: modeMatch[1], value: modeMatch[2] };
  }

  // Personalized: `personalized == "yes"` / `personalized != "no"`
  const personalizedMatch = condition.match(/^personalized\s*(==|!=)\s*"([^"]*)"$/);
  if (personalizedMatch) {
    return { type: 'personalized', op: personalizedMatch[1], value: personalizedMatch[2] };
  }

  // Duration: `nearest_milestone_months < 6` → time_to_nearest_milestone < "6 months"
  const durationMatch = condition.match(/^(\w+)_(days|months|years)\s*(<|>)\s*(\d+)$/);
  const durationField = durationMatch
    && Object.keys(DURATION_FIELDS).find(f => DURATION_FIELDS[f] === durationMatch[1]);
  if (durationMatch && durationField) {
    return { type: 'chart', field: durationField, op: durationMatch[3], value: `${durationMatch[4]} ${durationMatch[2]}` };
  }

  // Array membership: `shadows contains "X"` or `not shadows contains "X"`
  const containsMatch = condition.match(/^(not\s+)?(\w+)\s+contains\s+"([^"]*)"$/);
  if (containsMatch) {
    // List field: `defined_functions contains "X"` → definition, has defined, X
    for (const [field, def] of Object.entries(LIST_FIELDS)) {
      const op = Object.keys(def.operators).find(o =>
        def.operators[o].variable === containsMatch[2] && def.operators[o].negated === !!containsMatch[1]);
      if (op) return { type: 'chart', field, op, value: containsMatch[3] };
    }
    const op = containsMatch[1] ? 'not contains' : 'contains';
    return { type: 'chart', field: containsMatch[2], op, value: containsMatch[3] };
  }

  // Compound "any" with `or`: `field == "A" or field == "B"`
  for (const [anyLabel, def] of Object.entries(ANY_VALUES)) {
    const eqParts = def.members.map(m => `${def.field} == "${m}"`).join(' or ');
    const neqParts = def.members.map(m => `${def.field} != "${m}"`).join(' and ');
    if (condition === eqParts) return { type: 'chart', field: def.field, op: '==', value: anyLabel };
    if (condition === neqParts) return { type: 'chart', field: def.field, op: '!=', value: anyLabel };
  }
  // Standard: `field == "value"` or `field != "value"` (value may be empty for free-text fields).
  // A value never holds a quote, so `a == "x" or b == "y"` is unreadable, not one odd value.
  const match = condition.match(/^(\w+)\s*(==|!=)\s*"([^"]*)"$/);
  if (!match) return null;
  return { type: 'chart', field: match[1], op: match[2], value: match[3] };
}

/**
 * Compose structured parts into a Liquid condition string (chart field).
 * `not contains` isn't a Liquid operator; it becomes `not field contains "X"`
 * (`not` binds looser than `contains` in liquidjs, so it negates the whole test).
 */
export function composeCondition(field: string, op: string, value: string): string {
  const listField = LIST_FIELDS[field];
  if (listField) {
    const operator = listField.operators[op] ?? Object.values(listField.operators)[0];
    return `${operator.negated ? 'not ' : ''}${operator.variable} contains "${value}"`;
  }
  if (isDurationField(field)) {
    const duration = parseDuration(value) ?? { amount: 0, unit: 'months' };
    const durationOp = op === '>' ? '>' : '<';
    return `${DURATION_FIELDS[field]}_${duration.unit} ${durationOp} ${duration.amount}`;
  }
  if (op === 'contains') return `${field} contains "${value}"`;
  if (op === 'not contains') return `not ${field} contains "${value}"`;
  const any = ANY_VALUES[value];
  if (any) {
    if (op === '!=') {
      // All must not match: `field != "A" and field != "B"`
      return any.members.map(m => `${any.field} != "${m}"`).join(' and ');
    }
    // Any must match: `field == "A" or field == "B"`
    return any.members.map(m => `${any.field} == "${m}"`).join(' or ');
  }
  return `${field} ${op} "${value}"`;
}

/** Compose a newsletter engagement condition: newsletter_7.opened or newsletter_7.opened == false */
export function composeNewsletterCondition(num: number, property: string, negated = false): string {
  const base = `newsletter_${num}.${property}`;
  return negated ? `${base} == false` : base;
}


/** Compose a rendering-mode condition: mode == "web" */
export function composeModeCondition(op: string, value: string): string {
  return `mode ${op} "${value}"`;
}

/** Compose a personalized condition: personalized == "yes" */
export function composePersonalizedCondition(op: string, value: string): string {
  return `personalized ${op} "${value}"`;
}

// ---------------------------------------------------------------------------
// Several conditions in one if-then: "all of" (and) or "any of" (or)
// ---------------------------------------------------------------------------

export type ConditionJoin = 'and' | 'or';

/** Split on ` and ` / ` or ` outside quoted values. */
function splitJoins(condition: string): { parts: string[]; joins: ConditionJoin[] } {
  const parts: string[] = [];
  const joins: ConditionJoin[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i < condition.length; i++) {
    if (condition[i] === '"') quoted = !quoted;
    if (quoted) continue;
    const join = condition.startsWith(' and ', i) ? 'and' : condition.startsWith(' or ', i) ? 'or' : null;
    if (!join) continue;
    parts.push(condition.slice(start, i).trim());
    joins.push(join);
    i += join.length + 1;
    start = i + 1;
  }
  parts.push(condition.slice(start).trim());
  return { parts, joins };
}

/** The (any) expansion that starts at parts[i] under this join, as one row, and how many parts it takes. */
function anyExpansionAt(parts: string[], i: number, join: ConditionJoin): { row: string; length: number } | null {
  for (const def of Object.values(ANY_VALUES)) {
    const op = join === 'or' ? '==' : '!=';
    const members = def.members.map(m => `${def.field} ${op} "${m}"`);
    if (members.every((m, k) => parts[i + k] === m)) return { row: members.join(` ${join} `), length: members.length };
  }
  return null;
}

/**
 * An if-then's condition as rows the pickers can show, joined by one `and`
 * or `or`. A single condition (an (any) value included) is one row. null when
 * it mixes `and` with `or` (Liquid has no parentheses and reads a mix right to
 * left, so it rarely means what it looks like) or a row can't be read.
 */
export function parseConditionRows(condition: string): { join: ConditionJoin; rows: string[] } | null {
  if (parseCondition(condition)) return { join: 'and', rows: [condition] };
  const { parts, joins } = splitJoins(condition);
  if (!joins.length || joins.some(j => j !== joins[0])) return null;
  const join = joins[0];
  const rows: string[] = [];
  for (let i = 0; i < parts.length;) {
    const any = anyExpansionAt(parts, i, join);
    rows.push(any ? any.row : parts[i]);
    i += any ? any.length : 1;
  }
  return rows.every(r => parseCondition(r)) ? { join, rows } : null;
}

/** Rows back into one Liquid condition. */
export function composeConditionRows(join: ConditionJoin, rows: string[]): string {
  return rows.join(` ${join} `);
}

/**
 * Whether a value may be picked in a box joined this way. An (any) value is
 * itself an `or` (with ==) or an `and` (with !=), so it fits only a box with
 * the same join; any other value always fits.
 */
export function anyValueFits(value: string, op: string, join: ConditionJoin): boolean {
  if (!ANY_VALUES[value]) return true;
  return (op === '!=' ? 'and' : 'or') === join;
}
