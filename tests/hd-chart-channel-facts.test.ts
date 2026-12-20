import { describe, it, expect } from 'vitest';
import {
  isChannelConscious,
  definedStrengths,
  throatConnections,
  motorsToThroat,
  strengthThemes,
  consciousMercuryTrait,
  throatVoices,
} from '../lib/hd-chart/channel-facts';
import { channelStrengths, gateTraits, gateToCenter, THROAT_VOICES } from '../lib/hd-chart/constants';
import type { Chart, PlanetActivation } from '../lib/types/chart';

function planet(gate: number, activation: number, id = 0): PlanetActivation {
  return {
    id,
    base: 1,
    gate,
    line: 1,
    tone: 1,
    color: 1,
    fixing: { state: 0, triggers: [], conditioned: false },
    chartId: 0,
    longitude: 0,
    activation,
    basePercent: 0,
    gatePercent: 0,
    linePercent: 0,
    tonePercent: 0,
    colorPercent: 0,
  };
}

function channelIndex(pair: [number, number]): number {
  const i = channelStrengths.findIndex(
    (c) => c.gates[0] === pair[0] && c.gates[1] === pair[1],
  );
  if (i < 0) throw new Error(`no channel ${pair.join('-')}`);
  return i;
}

function chartWith(opts: {
  channels?: Array<[number, number]>;
  personality?: number[];
  design?: number[];
  extraPlanets?: PlanetActivation[];
}): Chart {
  const planets = [
    ...(opts.personality ?? []).map((g) => planet(g, 1)),
    ...(opts.design ?? []).map((g) => planet(g, 0)),
    ...(opts.extraPlanets ?? []),
  ];
  return {
    type: 0,
    view: 0,
    cross: 0,
    gates: [],
    group: { lb: false, theme: [], env: [] },
    sense: 0,
    cycles: { chiron: '', saturn: '', uranus: '', secondSaturn: '' },
    centers: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    planets,
    profile: 0,
    channels: (opts.channels ?? []).map(channelIndex),
    variable: 0,
    authority: 0,
    cognition: 0,
    definition: 0,
    motivation: 0,
    environment: 0,
    transference: 0,
    determination: 0,
    designBaseOrientation: 0,
    personalityBaseOrientation: 0,
  };
}

describe('channel facts', () => {
  it('photo chart: sacral and throat defined, no motor to throat', () => {
    const chart = chartWith({
      channels: [[7, 31], [10, 57], [42, 53], [30, 41]],
    });
    expect(motorsToThroat(chart)).toEqual([]);
    expect(throatConnections(chart)).toEqual([
      { fn: 'Identity & Direction', conscious: false },
    ]);
  });

  it('motor reaches throat through G', () => {
    const chart = chartWith({ channels: [[2, 14], [7, 31]] });
    expect(motorsToThroat(chart)).toEqual(['Energy Resource']);
  });

  it('solar plexus and ego reach the throat', () => {
    expect(motorsToThroat(chartWith({ channels: [[12, 22]] }))).toEqual(['Emotional Intelligence']);
    expect(motorsToThroat(chartWith({ channels: [[21, 45]] }))).toEqual(['Willpower']);
  });

  it('every throat voice gate is on the throat', () => {
    expect(THROAT_VOICES).toHaveLength(11);
    for (const { gate } of THROAT_VOICES) expect(gateToCenter[gate]).toBe(6);
  });

  it('root reaches throat through spleen', () => {
    const chart = chartWith({ channels: [[32, 54], [20, 57]] });
    expect(motorsToThroat(chart)).toContain('Drive & Stamina');
  });

  it('conscious needs a black activation on both gates', () => {
    const idx = channelIndex([7, 31]);
    expect(isChannelConscious(chartWith({ personality: [7, 31] }), idx)).toBe(true);
    expect(
      isChannelConscious(chartWith({ personality: [7, 31], design: [7] }), idx),
    ).toBe(true);
    expect(isChannelConscious(chartWith({ personality: [7], design: [31] }), idx)).toBe(false);
    expect(isChannelConscious(chartWith({ design: [7, 31] }), idx)).toBe(false);
  });

  it('function joined by a conscious and an unconscious channel reports both', () => {
    const chart = chartWith({
      channels: [[7, 31], [13, 33]],
      personality: [7, 31],
      design: [13, 33],
    });
    const result = throatConnections(chart).filter(
      (c) => c.fn === 'Identity & Direction',
    );
    expect(result).toHaveLength(2);
    expect(result.map((c) => c.conscious).sort()).toEqual([false, true]);
  });

  it('definedStrengths names each channel with its conscious flag', () => {
    const chart = chartWith({
      channels: [[7, 31], [13, 33]],
      personality: [7, 31],
    });
    expect(definedStrengths(chart)).toEqual([
      { name: channelStrengths[channelIndex([7, 31])].name, conscious: true },
      { name: channelStrengths[channelIndex([13, 33])].name, conscious: false },
    ]);
  });

  it('strength themes', () => {
    const chart = chartWith({ channels: [[30, 41], [32, 54], [2, 14]] });
    const expected = ['Empowerment', 'Sharing', 'Support'];
    expect(strengthThemes(chart)).toEqual(expected);
    expect(strengthThemes(chartWith({ channels: [[32, 54]] }))).toEqual([
      channelStrengths[channelIndex([32, 54])].thematic,
    ]);
    expect(strengthThemes(chartWith({}))).toEqual([]);
  });

  it('mercury uses the personality mercury only', () => {
    const chart = chartWith({
      extraPlanets: [planet(39, 1, 5), planet(42, 0, 5)],
    });
    expect(consciousMercuryTrait(chart)).toBe(gateTraits[39].trait);
    expect(consciousMercuryTrait(chartWith({ extraPlanets: [planet(42, 0, 5)] }))).toBeNull();
  });

  it('throat voices include hanging gates, in book order', () => {
    const chart = chartWith({ personality: [33, 31] });
    expect(throatVoices(chart)).toEqual(['I lead', 'I remember']);
  });

  it('throat voice condition matches exact voices only', () => {
    expect(throatVoices(chartWith({ design: [12] }))).toEqual(['I know I can try']);
    expect(throatVoices(chartWith({ design: [12] }))).not.toContain('I know');
  });

  it('reflector-like chart with no channels', () => {
    const chart = chartWith({});
    expect(definedStrengths(chart)).toEqual([]);
    expect(throatConnections(chart)).toEqual([]);
    expect(motorsToThroat(chart)).toEqual([]);
    expect(strengthThemes(chart)).toEqual([]);
    expect(consciousMercuryTrait(chart)).toBeNull();
    expect(throatVoices(chart)).toEqual([]);
  });
});
