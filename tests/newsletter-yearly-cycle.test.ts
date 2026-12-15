import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  resolveLiquid,
  buildContactPropertyValues,
  buildDynamicContactProperties,
  computeDerivedPropertyValues,
  extractDynamicSections,
} from '@/lib/newsletter/resolve';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import { YEARLY_CYCLE_PHASES } from '@/lib/yearly-cycle';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsChartData from './fixtures/shawns-chart.json';

// Shawn: Design date Jan 10, birthday Apr 7 (UTC-5)
const record = shawnsChartData[0] as unknown as { chart: ChartRecord };
const chart = parseChartForEmail(record.chart.chart, record.chart.meta.birthData.time);

const JAN_20 = new Date('2027-01-20T17:00:00Z'); // Design to birthday, 77 days before
const MAY_1 = new Date('2027-05-01T17:00:00Z'); // month after birthday, 24 days after

const condition = (expr: string) => `{% if ${expr} %}YES{% else %}NO{% endif %}`;

describe('yearly cycle in newsletters', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is a condition and a variable as of the given time', async () => {
    expect(await resolveLiquid(condition('yearly_cycle == "Design to birthday"'), { chart, asOf: JAN_20 })).toBe('YES');
    expect(await resolveLiquid('{{ time_from_birthday }}', { chart, asOf: JAN_20 })).toBe('2 months, 18 days');
    expect(await resolveLiquid(condition('yearly_cycle == "Month after birthday"'), { chart, asOf: MAY_1 })).toBe('YES');
    expect(await resolveLiquid('{{ time_from_birthday }}', { chart, asOf: MAY_1 })).toBe('24 days');
  });

  it('is as of now when no time is given', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(MAY_1);
    expect(await resolveLiquid('{{ yearly_cycle }}', { chart })).toBe('Month after birthday');
  });

  it('is empty for a chart without birth times', async () => {
    const noTimes = parseChartForEmail(record.chart.chart, null);
    expect(await resolveLiquid('[{{ yearly_cycle }}][{{ time_from_birthday }}]', { chart: noTimes, asOf: JAN_20 }))
      .toBe('[][]');
  });

  it('are not shared contact properties, which later syncs would overwrite before the send', () => {
    const values = buildContactPropertyValues(chart);
    for (const key of ['yearly_cycle', 'time_from_birthday', 'nearest_milestone', 'nearest_milestone_timing', 'time_to_nearest_milestone']) {
      expect(values).not.toHaveProperty(key);
    }
  });

  it('become properties of the issue in a broadcast', () => {
    const { broadcastTemplate, derivedProperties } = extractDynamicSections(
      "<p>{{ time_from_birthday }} days, {{ yearly_cycle | downcase }}, {{ nearest_milestone | default: 'none' }}</p>",
      7,
      1,
    );
    expect(broadcastTemplate).toBe(
      '<p>{{{contact.n1_07_time_from_birthday}}} days, {{{contact.n1_07_yearly_cycle_downcased}}}, {{{contact.n1_07_nearest_milestone|none}}}</p>',
    );
    expect(derivedProperties).toEqual([
      { propertyKey: 'n1_07_time_from_birthday', baseVar: 'time_from_birthday', filter: '' },
      { propertyKey: 'n1_07_yearly_cycle_downcased', baseVar: 'yearly_cycle', filter: 'downcase' },
      { propertyKey: 'n1_07_nearest_milestone', baseVar: 'nearest_milestone', filter: '' },
    ]);
  });

  it('render dynamic sections as of the given time', async () => {
    const html = `<p>Hi</p>${condition('yearly_cycle == "Month after birthday"')}`;
    const props = await buildDynamicContactProperties(html, chart, 7, 1, null, null, MAY_1);
    expect(Object.values(props)).toContain('YES');
  });

  it('compute derived values as of the given time', async () => {
    const values = await computeDerivedPropertyValues(
      [
        { baseVar: 'yearly_cycle', filter: 'upcase', propertyKey: 'yearly_cycle_upcased' },
        { baseVar: 'time_from_birthday', filter: '', propertyKey: 'n1_07_time_from_birthday' },
      ],
      chart,
      undefined,
      undefined,
      undefined,
      MAY_1,
    );
    expect(values).toEqual({ yearly_cycle_upcased: 'MONTH AFTER BIRTHDAY', n1_07_time_from_birthday: '24 days' });
  });

  it('time the nearest milestone as of the given time too', async () => {
    // Second Saturn Return is 2032-07-07: within 3.5 years from mid-2029
    expect(await resolveLiquid('{{ nearest_milestone }}', { chart, asOf: new Date('2029-06-01T00:00:00Z') }))
      .toBe('60 Year');
  });
});

describe('yearly cycle fields in the editor', () => {
  const field = (key: string) => EMAIL_FIELDS.find(f => f.key === key);

  it('offer each phase', () => {
    expect(field('yearly_cycle')?.values).toEqual(Object.values(YEARLY_CYCLE_PHASES));
  });

  it('offer the time to or from the birthday', () => {
    expect(field('time_from_birthday')).toBeDefined();
  });
});

describe('yearly cycle for the sample chart (anonymous web readers)', () => {
  it('has a Design time three months before the birth, so it has a phase', async () => {
    const { SAMPLE_CHART } = await import('@/lib/newsletter/sample-chart');
    // Born Aug 27 (UTC+12); Design May 27. Jun 1 is 87 days before the birthday.
    expect(await resolveLiquid('{{ yearly_cycle }}, {{ time_from_birthday }}', {
      chart: SAMPLE_CHART,
      asOf: new Date('2027-06-01T00:00:00Z'),
    })).toBe('Design to birthday, 2 months, 26 days');
  });
});
