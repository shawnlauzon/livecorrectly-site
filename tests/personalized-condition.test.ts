import { describe, it, expect } from 'vitest';
import {
  composePersonalizedCondition,
  parseCondition,
  PERSONALIZED_VALUES,
} from '@/lib/newsletter/condition-syntax';
import { buildLiquidContext, resolveLiquid } from '@/lib/newsletter/resolve';
import { SAMPLE_CHART } from '@/lib/newsletter/sample-chart';
import { inlineConditionLabel } from '@/app/admin/newsletters/[id]/[number]/inline-condition-node';
import { branchLabels } from '@/lib/newsletter/just-for-you';

const body = '<p>{% if personalized == "yes" %}Yours{% else %}Example{% endif %}</p>';
const render = (options: Parameters<typeof resolveLiquid>[1]) =>
  resolveLiquid(body, { boxConditionals: false, ...options });

describe('the Personalized condition', () => {
  it('parses and composes like Mode', () => {
    expect(PERSONALIZED_VALUES).toEqual(['yes', 'no']);
    expect(composePersonalizedCondition('==', 'yes')).toBe('personalized == "yes"');
    expect(parseCondition('personalized != "no"')).toEqual({ type: 'personalized', op: '!=', value: 'no' });
  });

  it('is yes in every email', async () => {
    expect(await render({ chart: SAMPLE_CHART, mode: 'email' })).toBe('<p>Yours</p>');
    // Broadcast sections and P.S. properties are rendered from this context
    expect(buildLiquidContext(SAMPLE_CHART, 'email').personalized).toBe('yes');
  });

  it('is yes on the web for a reader the site knows', async () => {
    expect(await render({ chart: SAMPLE_CHART, mode: 'web' })).toBe('<p>Yours</p>');
  });

  it('is no on the web’s example version (the sample chart)', async () => {
    expect(await render({ chart: SAMPLE_CHART, mode: 'web', highlightChartValues: true })).toBe('<p>Example</p>');
    expect(await render({ mode: 'web' })).toBe('<p>Example</p>');
  });

  it('reads as words on an inline chip', () => {
    expect(inlineConditionLabel('if', 'personalized == "no"')).toBe('IF Personalized = no');
    expect(inlineConditionLabel('if', 'mode != "web"')).toBe('IF Mode ≠ web');
  });

  it('gets no "Just for you" box: the example version is for no one in particular', () => {
    expect(branchLabels(['personalized == "yes"', null])).toEqual([null, null]);
  });
});
