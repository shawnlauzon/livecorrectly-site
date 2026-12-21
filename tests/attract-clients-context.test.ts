import { describe, it, expect } from 'vitest';
import { parseChartForEmail, parseChartRecordForEmail } from '../lib/hd-chart/parse-for-email';
import { buildContactPropertyValues, buildLiquidContext, TIME_DEPENDENT_VARS } from '../lib/newsletter/resolve';
import type { BirthTime, ChartRecord } from '../lib/types/chart';
import shawnsFixture from './fixtures/shawns-chart.json';
import sevillaFixture from './fixtures/sevilla-chart.json';
import { chartWith } from './helpers/chart-with';

const record = (fixture: unknown) => (fixture as Array<{ chart: ChartRecord }>)[0].chart;
const contextOf = (rec: ChartRecord) => buildLiquidContext(parseChartRecordForEmail(rec), 'web');

describe('attract-clients variables', () => {
  it('gives the title and the top two shadows', () => {
    const ctx = contextOf(record(shawnsFixture));
    // The title's words are each their own variable; the title itself isn't one
    expect(ctx).not.toHaveProperty('lc_attract_clients_title');
    expect(ctx.lc_quality_type).toBe('seductive');
    expect(ctx.lc_circuit_type).toBe('tribal');
    expect(ctx.lc_voice).toBe('jazz');
    expect(ctx.lc_communication_type).toBe('storyteller');
    expect(ctx.conscious_mercury_circuit).toBe('Experiential Sharing');
    expect(ctx).not.toHaveProperty('lc_communication_style');
    expect(ctx.strongest_circuit).toBe('Support');
    expect(ctx.top_shadow_list).toEqual(['Overcompensating', 'Touchy & nervous']);
    expect(ctx.top_shadows).toBe('Overcompensating, Touchy & nervous');
    expect(ctx.missing_piece).toBe('');
    expect(ctx.missing_piece_split).toBe('');
  });

  it('names the wide split shadow the engine way and gives its missing piece', () => {
    const ctx = contextOf(record(sevillaFixture));
    expect((ctx.top_shadow_list as string[])[0]).toBe('Blaming others for something missing');
    expect(ctx.lc_voice).toBe("rock'n'roll");
    // Its own word, even where the title leaves it off as a repeat of "Storytelling"
    expect(ctx.lc_communication_type).toBe('storyteller');
    expect(ctx.missing_piece_split).toBe('wide');
    expect(ctx.missing_piece).not.toBe('');
  });

  it('never gives a triple split the something-missing shadow', () => {
    const data = parseChartForEmail(chartWith({ overrides: { definition: 3 } }), null);
    expect(data.shadows.some(s => s.endsWith('for something missing'))).toBe(false);
    expect(data.missingPiece).toBe('');
  });

  it('uses the engine fallback when a split has no missing piece', () => {
    const data = parseChartForEmail(chartWith({ overrides: { definition: 2, bridges: null } }), null);
    expect(data.missingPiece).toBe('that one missing piece');
    expect(data.missingPieceSplit).toBe('simple');
  });

  it('has no age group without a birth time', () => {
    const rec = { ...record(shawnsFixture), meta: {} } as unknown as ChartRecord;
    expect(contextOf(rec).age_group).toBe('');
  });

  it('works out the age group as of the given time', () => {
    const born = { utc: '1997-06-15T12:00:00Z', timezone: { id: 'UTC', name: 'UTC', offset: 0 } } as BirthTime;
    const data = { ...parseChartForEmail(chartWith({}), null), birthTime: born };
    expect(buildLiquidContext(data, 'web', null, new Date('2027-06-14T12:00:00Z')).age_group).toBe('under 30');
    expect(buildLiquidContext(data, 'web', null, new Date('2027-06-15T12:00:00Z')).age_group).toBe('30 to 49');
  });

  it('keeps the age group out of shared contact properties', () => {
    expect(TIME_DEPENDENT_VARS.has('age_group')).toBe(true);
    const values = buildContactPropertyValues(parseChartRecordForEmail(record(shawnsFixture)));
    expect(values.lc_circuit_type).toBe('tribal');
    expect(values).not.toHaveProperty('lc_attract_clients_title');
    expect(values).not.toHaveProperty('age_group');
  });

  it('gives the text values for "What this is based on"', () => {
    const ctx = contextOf(record(shawnsFixture));
    expect(ctx.circuits).toBe((ctx.circuit_list as string[]).join(', '));
    expect(ctx.strength_names).toBe((ctx.strengths as string[]).join(', '));
    expect(ctx.definition_type).toMatch(/^(none|single|split|triple split|quadruple split)$/);
    expect(ctx.conscious_mercury_gate).toMatch(/^\d+\.\d$/);
  });

  it('gives the shortened Career Type, without Classic or Express', () => {
    expect(contextOf(record(shawnsFixture)).career_type_short).toBe('Builder');
    expect(contextOf(record(sevillaFixture)).career_type_short).toBe('Advisor');
    const evaluator = parseChartForEmail(chartWith({ overrides: { type: 4 } }), null);
    expect(buildLiquidContext(evaluator, 'web').career_type_short).toBe('Evaluator');
  });
});
