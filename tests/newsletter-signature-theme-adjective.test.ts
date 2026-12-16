import { describe, it, expect } from 'vitest';
import { resolveLiquid, buildContactPropertyValues } from '@/lib/newsletter/resolve';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import type { ChartRecord } from '@/lib/types/chart';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';
import shawnsChartData from './fixtures/shawns-chart.json';

const record = shawnsChartData[0] as unknown as { chart: ChartRecord };
const chart = parseChartRecordForEmail(record.chart);

describe('signature_theme_adjective', () => {
  it('prints the adjective form of the signature theme', async () => {
    expect(await resolveLiquid('{{ signature_theme_adjective }}', { chart })).toBe(chart.signatureThemeAdjective);
    expect(chart.signatureThemeAdjective).toBe('satisfied');
  });

  it('can be used in a condition', async () => {
    expect(await resolveLiquid(
      '{% if signature_theme_adjective == "satisfied" %}YES{% else %}NO{% endif %}', { chart },
    )).toBe('YES');
  });

  it('is a contact property for Resend sends', () => {
    expect(buildContactPropertyValues(chart)).toMatchObject({ signature_theme_adjective: 'satisfied' });
  });

  it('sits next to Signature Theme in the editor field list', () => {
    const keys = EMAIL_FIELDS.map(f => f.key);
    expect(keys.indexOf('signature_theme_adjective')).toBe(keys.indexOf('signature_theme') + 1);
    expect(EMAIL_FIELDS.find(f => f.key === 'signature_theme_adjective')).toMatchObject({
      label: 'Signature Theme (Adjective)',
      values: ['satisfied', 'peaceful', 'successful', 'surprised'],
    });
  });
});
