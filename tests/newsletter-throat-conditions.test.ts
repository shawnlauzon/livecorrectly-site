import { describe, it, expect } from 'vitest';
import { resolveLiquid, buildContactPropertyValues } from '../lib/newsletter/resolve';
import { parseChartForEmail } from '../lib/hd-chart/parse-for-email';
import { gateTraits } from '../lib/hd-chart/constants';
import { chartWith, planet } from './helpers/chart-with';
import type { Chart } from '../lib/types/chart';

const parse = (chart: Chart) => parseChartForEmail(chart, null);
const render = (template: string, chart: Chart) => resolveLiquid(template, { chart: parse(chart), mode: 'web' });
const yesNo = (cond: string) => `{% if ${cond} %}YES{% else %}NO{% endif %}`;

describe('throat conditions in newsletter Liquid', () => {
  it('conscious Throat connection needs a conscious channel', async () => {
    const conscious = chartWith({ channels: [[7, 31]], personality: [7, 31] });
    const unconscious = chartWith({ channels: [[7, 31]], design: [7, 31] });
    const cond = yesNo('conscious_throat_connections contains "Identity & Direction"');
    expect(await render(cond, conscious)).toBe('YES');
    expect(await render(cond, unconscious)).toBe('NO');
    expect(await render(yesNo('unconscious_throat_connections contains "Identity & Direction"'), unconscious)).toBe('YES');
  });

  it('de-duplicates a Function reached by two channels', () => {
    const chart = chartWith({ channels: [[7, 31], [1, 8]], personality: [7, 31, 1, 8] });
    expect(parse(chart).consciousThroatConnections).toEqual(['Identity & Direction']);
  });

  it('motors to the Throat', async () => {
    const chart = chartWith({ channels: [[2, 14], [7, 31]] });
    expect(await render(yesNo('motors_to_throat contains "Energy Resource"'), chart)).toBe('YES');
  });

  it('throat_voices joins the voices', async () => {
    const chart = chartWith({ personality: [31, 33] });
    expect(await render('{{ throat_voices }}', chart)).toBe('I lead, I remember');
  });

  it('throat voice condition matches exact voices only', async () => {
    const chart = chartWith({ personality: [12] });
    expect(await render(yesNo('throat_voice_list contains "I know"'), chart)).toBe('NO');
    expect(await render(yesNo('throat_voice_list contains "I know I can try"'), chart)).toBe('YES');
  });

  it('conscious Mercury trait', async () => {
    const chart = chartWith({ extraPlanets: [planet(1, 1, 5)] });
    expect(await render('{{ conscious_mercury_trait }}', chart)).toBe(gateTraits[1].trait);
    expect(await render('[{{ conscious_mercury_trait }}]', chartWith({}))).toBe('[]');
  });

  it('strengths lists split by conscious', async () => {
    const chart = chartWith({ channels: [[7, 31]], personality: [7, 31] });
    const data = parse(chart);
    expect(data.strengths).toHaveLength(1);
    expect(data.consciousStrengths).toEqual(data.strengths);
    expect(data.unconsciousStrengths).toEqual([]);
    expect(await render(yesNo(`conscious_strengths contains "${data.strengths[0]}"`), chart)).toBe('YES');
  });

  it('broadcast contact properties carry the Mercury trait and voices', () => {
    const chart = chartWith({ personality: [31, 33], extraPlanets: [planet(1, 1, 5)] });
    const values = buildContactPropertyValues(parse(chart));
    expect(values.conscious_mercury_trait).toBe(gateTraits[1].trait);
    expect(values.throat_voices).toBe('I lead, I remember');
  });
});
