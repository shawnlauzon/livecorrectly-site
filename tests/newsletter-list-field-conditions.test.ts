import { describe, it, expect } from 'vitest';
import { resolveLiquid } from '@/lib/newsletter/resolve';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import {
  LIST_FIELDS,
  parseCondition,
  composeCondition,
  DEFINITION_FIELD,
  DEFINITION_OPERATORS,
} from '@/lib/newsletter/condition-syntax';
import {
  EMAIL_FIELDS,
  STRENGTH_NAMES,
  THROAT_CONNECTION_NAMES,
  MOTOR_NAMES,
  STRENGTH_THEME_NAMES,
  THROAT_VOICE_NAMES,
} from '@/lib/newsletter/email-fields';
import { MOTOR_CENTER_INDEXES, centerIndexToFunction } from '@/lib/hd-chart/constants';
import { chartWith } from './helpers/chart-with';

// Socialness (12-22): Throat to Solar Plexus, conscious. Gate 12 is the voice "I know I can try".
const chart = parseChartForEmail(
  chartWith({ channels: [[12, 22]], personality: [12, 22] }),
  null,
);

const render = (condition: string) =>
  resolveLiquid(`{% if ${condition} %}YES{% else %}NO{% endif %}`, { chart });
const check = (field: string, op: string, value: string) => render(composeCondition(field, op, value));

describe('LIST_FIELDS', () => {
  const sampleValue: Record<string, string> = {
    definition: 'Willpower',
    strength: 'Socialness',
    throat_connection: 'Emotional Intelligence',
    motor_to_throat: 'Emotional Intelligence',
    strength_theme: 'Empowerment',
    throat_voice: 'I know',
    circuit: 'Logical Sharing',
    other_circuit: 'Support',
    top_shadow_in: 'Overcompensating',
  };

  it('has every expected field', () => {
    expect(Object.keys(LIST_FIELDS)).toEqual(Object.keys(sampleValue));
  });

  it('round-trips every field and operator through compose and parse', () => {
    for (const [field, def] of Object.entries(LIST_FIELDS)) {
      for (const op of Object.keys(def.operators)) {
        const value = sampleValue[field];
        expect(parseCondition(composeCondition(field, op, value))).toEqual({ type: 'chart', field, op, value });
      }
    }
  });

  it('keeps the Definition exports', () => {
    expect(DEFINITION_FIELD).toBe('definition');
    expect(DEFINITION_OPERATORS).toEqual(['has defined', 'has undefined', 'has open']);
  });

  it('composes negation as `not variable contains`', () => {
    expect(composeCondition('strength', "doesn't have", 'Power')).toBe('not strengths contains "Power"');
    expect(composeCondition('throat_voice', 'has voice', 'I know')).toBe('throat_voice_list contains "I know"');
  });
});

describe('list field conditions on a chart', () => {
  it('Strength', async () => {
    expect(await check('strength', 'has', 'Socialness')).toBe('YES');
    expect(await check('strength', "doesn't have", 'Socialness')).toBe('NO');
    expect(await check('strength', 'has', 'Power')).toBe('NO');
    expect(await check('strength', "doesn't have", 'Power')).toBe('YES');
    expect(await check('strength', 'has, consciously', 'Socialness')).toBe('YES');
    expect(await check('strength', 'has, unconsciously', 'Socialness')).toBe('NO');
  });

  it('Communication & Action connected to', async () => {
    expect(await check('throat_connection', 'connected', 'Emotional Intelligence')).toBe('YES');
    expect(await check('throat_connection', 'not connected', 'Emotional Intelligence')).toBe('NO');
    expect(await check('throat_connection', 'connected', 'Willpower')).toBe('NO');
    expect(await check('throat_connection', 'not connected', 'Willpower')).toBe('YES');
    expect(await check('throat_connection', 'connected, consciously', 'Emotional Intelligence')).toBe('YES');
    expect(await check('throat_connection', 'connected, unconsciously', 'Emotional Intelligence')).toBe('NO');
  });

  it('Motor connected to Throat', async () => {
    expect(await check('motor_to_throat', 'has', 'Emotional Intelligence')).toBe('YES');
    expect(await check('motor_to_throat', "doesn't have", 'Emotional Intelligence')).toBe('NO');
    expect(await check('motor_to_throat', 'has', 'Willpower')).toBe('NO');
    expect(await check('motor_to_throat', "doesn't have", 'Willpower')).toBe('YES');
  });

  it('Strength themes', async () => {
    expect(await check('strength_theme', 'has', 'Empowerment')).toBe('YES');
    expect(await check('strength_theme', "doesn't have", 'Empowerment')).toBe('NO');
    expect(await check('strength_theme', 'has', 'Support')).toBe('NO');
  });

  it('Throat voice matches exact voices only', async () => {
    expect(await check('throat_voice', 'has voice', 'I know I can try')).toBe('YES');
    expect(await check('throat_voice', 'has voice', 'I know')).toBe('NO');
    expect(await check('throat_voice', "doesn't have voice", 'I know')).toBe('YES');
  });

  it('Conscious Mercury Trait is an ordinary field', async () => {
    const field = EMAIL_FIELDS.find(f => f.key === 'conscious_mercury_trait');
    expect(field?.values?.length).toBeGreaterThan(0);
    expect(field?.values).toEqual([...field!.values!].sort());
    expect(EMAIL_FIELDS.find(f => f.key === 'throat_voices')?.label).toBe('Throat Voices');
  });
});

describe('list field values', () => {
  it('motor names are the Functions of the motor centers', () => {
    expect([...MOTOR_NAMES].sort()).toEqual(MOTOR_CENTER_INDEXES.map(i => centerIndexToFunction[i]).sort());
  });

  it('generic contains conditions still parse as contains', () => {
    expect(parseCondition('shadows contains "X"')).toEqual({ type: 'chart', field: 'shadows', op: 'contains', value: 'X' });
    expect(parseCondition('not qualities contains "X"')).toEqual({ type: 'chart', field: 'qualities', op: 'not contains', value: 'X' });
  });

  it('has 36 unique Strengths', () => {
    expect(STRENGTH_NAMES).toHaveLength(36);
    expect(new Set(STRENGTH_NAMES).size).toBe(36);
  });

  it('has the Functions, motors, themes and voices', () => {
    expect(THROAT_CONNECTION_NAMES).toHaveLength(8);
    expect(THROAT_CONNECTION_NAMES).not.toContain('Communication & Action');
    expect(THROAT_CONNECTION_NAMES).not.toContain('Bringing Traits/Strengths');
    expect(MOTOR_NAMES).toHaveLength(4);
    expect(STRENGTH_THEME_NAMES).toEqual(['Empowerment', 'Sharing', 'Support']);
    expect(THROAT_VOICE_NAMES).toHaveLength(11);
  });
});
