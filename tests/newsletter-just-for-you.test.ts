import { describe, it, expect } from 'vitest';
import { branchLabels } from '@/lib/newsletter/just-for-you';
import { resolveLiquid, buildDynamicContactProperties } from '@/lib/newsletter/resolve';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsChartData from './fixtures/shawns-chart.json';

const record = shawnsChartData[0] as unknown as { chart: ChartRecord };
const chart = parseChartRecordForEmail(record.chart);
const initiator = { ...chart, careerDesign: 'Initiator' };

describe('branchLabels', () => {
  it('names the value a branch matches', () => {
    expect(branchLabels(['career_type == "Initiator"'])).toEqual(['Initiator']);
  });

  it('negates a not-equal branch', () => {
    expect(branchLabels(['career_type != "Initiator"'])).toEqual(['Not Initiator']);
  });

  it('drops "(any)" from a compound value', () => {
    expect(branchLabels(['career_type == "Classic Builder" or career_type == "Express Builder"']))
      .toEqual(['Builder']);
  });

  it('names the shadow a contains branch tests', () => {
    expect(branchLabels(['shadows contains "Overcompensating"', null]))
      .toEqual(['Overcompensating', 'Not Overcompensating']);
  });

  it('names the center status of a Definition branch', () => {
    expect(branchLabels(['defined_functions contains "Communication & Action"', null]))
      .toEqual(['Defined Communication & Action', 'Undefined Communication & Action']);
  });

  it('labels the else of a single equal branch as not that value', () => {
    expect(branchLabels(['career_type == "Initiator"', null])).toEqual(['Initiator', 'Not Initiator']);
  });

  it('labels the else of a single not-equal branch as that value', () => {
    expect(branchLabels(['career_type != "Initiator"', null])).toEqual(['Not Initiator', 'Initiator']);
  });

  it('names the one value an else is left with', () => {
    expect(branchLabels([
      'career_type == "Classic Builder" or career_type == "Express Builder"',
      'career_type == "Initiator"',
      'career_type == "Advisor"',
      null,
    ])).toEqual(['Builder', 'Initiator', 'Advisor', 'Evaluator']);
  });

  it('collapses the values left to a compound value', () => {
    expect(branchLabels([
      'career_type == "Initiator"',
      'career_type == "Advisor"',
      'career_type == "Evaluator"',
      null,
    ])).toEqual(['Initiator', 'Advisor', 'Evaluator', 'Builder']);
  });

  it('lists two values left', () => {
    expect(branchLabels(['career_type == "Initiator"', 'career_type == "Advisor"', 'career_type == "Evaluator"', 'career_type == "Classic Builder"', null]))
      .toEqual(['Initiator', 'Advisor', 'Evaluator', 'Classic Builder', 'Express Builder']);
    expect(branchLabels(['type == "Generator"', 'type == "Manifesting Generator"', 'type == "Manifestor"', null]))
      .toEqual(['Generator', 'Manifesting Generator', 'Manifestor', 'Projector or Reflector']);
  });

  it('names the values an else excludes when too many are left', () => {
    expect(branchLabels(['top_shadow == "Overcompensating"', 'top_shadow == "Losing focus"', null])[2])
      .toBe('Not Overcompensating or Losing focus');
  });

  it('gives an else on different fields no name', () => {
    expect(branchLabels(['career_type == "Initiator"', 'type == "Projector"', null])[2]).toBe('');
  });

  it('does not box engagement or mode branches', () => {
    expect(branchLabels(['newsletter_7.opened', null])).toEqual([null, null]);
    expect(branchLabels(['mode == "web"', null])).toEqual([null, null]);
  });
});

const P = '<p style="margin:0">';
const section = (body: string) =>
  `${P}Before</p><span>{% if career_type == "Initiator" %}</span>${P}${body}</p><span>{% else %}</span>${P}Other</p><span>{% endif %}</span>${P}After</p>`;

describe('Just for you sections', () => {
  it('box the branch the reader gets, labeled with what it matched', async () => {
    const html = await resolveLiquid(section('Initiators only'), { chart: initiator });
    expect(html).toMatch(/<table[^>]*class="just-for-you"[\s\S]*Just for you \(Initiator\)[\s\S]*Initiators only[\s\S]*<\/table>/);
    expect(html).not.toContain('Other');
  });

  it('box the else branch with the inferred label', async () => {
    const html = await resolveLiquid(section('Initiators only'), { chart: { ...chart, careerDesign: 'Advisor' } });
    expect(html).toContain('Just for you (Not Initiator)');
    expect(html).toContain('Other');
  });

  it('leave content outside the conditional unboxed', async () => {
    const html = await resolveLiquid(section('x'), { chart: initiator });
    expect(html).toMatch(/^<p style="margin:0">Before<\/p>/);
    expect(html).toMatch(/<\/table><span><\/span><p style="margin:0">After<\/p>$/);
  });

  it('use a styled block on the web', async () => {
    const html = await resolveLiquid(section('Initiators only'), { chart: initiator, mode: 'web' });
    expect(html).toContain('<div class="just-for-you"><p class="just-for-you-label">Just for you (Initiator)</p>');
    expect(html).not.toContain('<table');
  });

  it('escape the label', async () => {
    const html = await resolveLiquid(
      `<span>{% if defined_functions contains "Communication &amp; Action" %}</span>${P}x</p><span>{% endif %}</span>`,
      { chart: { ...chart, definedFunctions: ['Communication & Action'] } },
    );
    expect(html).toContain('Just for you (Defined Communication &amp; Action)');
  });

  it('do not box conditionals inside a sentence', async () => {
    const html = await resolveLiquid(`${P}You {% if career_type == "Initiator" %}start{% endif %} things</p>`, { chart: initiator });
    expect(html).toBe(`${P}You start things</p>`);
  });

  it('do not box engagement sections', async () => {
    const html = await resolveLiquid(
      `<span>{% if newsletter_7.opened %}</span>${P}Welcome back</p><span>{% endif %}</span>`,
      { chart, engagement: { newsletters: new Map([[7, { delivered: true, opened: true, clicked: false }]]) } },
    );
    expect(html).toContain('Welcome back');
    expect(html).not.toContain('Just for you');
  });

  it('are boxed in broadcast sections too', async () => {
    const props = await buildDynamicContactProperties(section('Initiators only'), initiator, 5, 1);
    expect(Object.values(props).join('')).toContain('Just for you (Initiator)');
  });
});

describe('Just for you box color', () => {
  it('is its own color, not the plum-soft of the library block and callouts', async () => {
    const html = await resolveLiquid(section('x'), { chart: initiator });
    expect(html).toContain('background-color:#E3EFED');
    expect(html).not.toContain('#F0E6EB');
  });
});
