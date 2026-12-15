import { describe, it, expect } from 'vitest';
import {
  composeCondition,
  parseCondition,
  DURATION_OPERATORS,
  DURATION_UNITS,
  isDurationField,
} from '@/lib/newsletter/condition-syntax';
import { resolveLiquid } from '@/lib/newsletter/resolve';
import { branchLabels } from '@/lib/newsletter/just-for-you';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsChartData from './fixtures/shawns-chart.json';

const FIELD = 'time_to_nearest_milestone';

describe('time to nearest milestone as a < or > condition', () => {
  it('is a duration field offering < and > in days, months or years', () => {
    expect(isDurationField(FIELD)).toBe(true);
    expect(isDurationField('nearest_milestone')).toBe(false);
    expect(DURATION_OPERATORS).toEqual(['<', '>']);
    expect(DURATION_UNITS).toEqual(['days', 'months', 'years']);
  });

  it('composes to a number comparison in the chosen unit', () => {
    expect(composeCondition(FIELD, '<', '6 months')).toBe('nearest_milestone_months < 6');
    expect(composeCondition(FIELD, '>', '2 years')).toBe('nearest_milestone_years > 2');
    expect(composeCondition(FIELD, '<', '45 days')).toBe('nearest_milestone_days < 45');
  });

  it('parses back to the field, operator and duration', () => {
    expect(parseCondition('nearest_milestone_months < 6')).toEqual({ type: 'chart', field: FIELD, op: '<', value: '6 months' });
    expect(parseCondition('nearest_milestone_years > 2')).toEqual({ type: 'chart', field: FIELD, op: '>', value: '2 years' });
  });

  it('labels its "Just for you" boxes with the duration', () => {
    expect(branchLabels(['nearest_milestone_months < 6', null]))
      .toEqual(['Within 6 months of your milestone', 'More than 6 months from your milestone']);
    expect(branchLabels(['nearest_milestone_years > 2', null]))
      .toEqual(['More than 2 years from your milestone', 'Within 2 years of your milestone']);
  });

  it('says a single unit in the singular', () => {
    expect(branchLabels(['nearest_milestone_months < 1'])).toEqual(['Within 1 month of your milestone']);
    expect(branchLabels(['nearest_milestone_days > 1'])).toEqual(['More than 1 day from your milestone']);
  });
});

describe('evaluating it', () => {
  // Shawn's nearest milestone on Oct 2, 2026 is his 50 Year (Chiron Return, Apr 22, 2024):
  // 893.5 days, about 29.4 months, 2.4 years ago
  const chart = parseChartRecordForEmail((shawnsChartData[0] as unknown as { chart: ChartRecord }).chart);
  const asOf = new Date('2026-10-02T12:00:00Z');
  const test = (condition: string) =>
    resolveLiquid(`{% if ${condition} %}YES{% else %}NO{% endif %}`, { chart, asOf });

  it('compares the time to or since it, in the chosen unit', async () => {
    expect(await test(composeCondition(FIELD, '<', '30 months'))).toBe('YES');
    expect(await test(composeCondition(FIELD, '>', '30 months'))).toBe('NO');
    expect(await test(composeCondition(FIELD, '>', '2 years'))).toBe('YES');
    expect(await test(composeCondition(FIELD, '<', '2 years'))).toBe('NO');
    expect(await test(composeCondition(FIELD, '<', '900 days'))).toBe('YES');
    expect(await test(composeCondition(FIELD, '>', '890 days'))).toBe('YES');
  });

  it('matches neither for a chart without milestones', async () => {
    const none = { ...chart, cycles: null };
    const r = (c: string) => resolveLiquid(`{% if ${c} %}YES{% else %}NO{% endif %}`, { chart: none, asOf });
    expect(await r('nearest_milestone_months < 6')).toBe('NO');
    expect(await r('nearest_milestone_months > 6')).toBe('NO');
  });
});
