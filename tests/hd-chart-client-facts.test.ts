import { describe, it, expect } from 'vitest';
import {
  CIRCUIT_CHANNELS,
  attractClientsTitle,
  circuitWord,
  voiceWord,
  ageGroup,
  communicationStyle,
  consciousMercuryCircuit,
  qualityWord,
  strongestCircuit,
  circuitsOf,
} from '../lib/hd-chart/client-facts';
import { channelStrengths } from '../lib/hd-chart/constants';
import type { BirthTime, ChartRecord } from '../lib/types/chart';
import shawnsFixture from './fixtures/shawns-chart.json';
import sevillaFixture from './fixtures/sevilla-chart.json';
import { chartWith, planet } from './helpers/chart-with';

const engineChart = (fixture: unknown) => (fixture as Array<{ chart: ChartRecord }>)[0].chart.chart;

/** Personality Mercury (planet id 5) on a gate. */
const mercury = (gate: number) => planet(gate, 1, 5);

const ALL_DEFINED = [2, 2, 2, 2, 2, 2, 2, 2, 2];

describe('attractClientsTitle', () => {
  it('gives the expected titles for the two fixture charts', () => {
    expect(attractClientsTitle(engineChart(shawnsFixture))).toBe('Seductive Tribal Builder, jazz-style storyteller');
    expect(attractClientsTitle(engineChart(sevillaFixture))).toBe("Seductive Storytelling Advisor, rock'n'roll-style");
  });

  it('calls an Evaluator a Facilitator, with no circuit word', () => {
    const chart = chartWith({ extraPlanets: [mercury(1)], overrides: { type: 4, profile: 46 } });
    expect(strongestCircuit(chart)).toBe('None');
    expect(attractClientsTitle(chart)).toBe('Trusted Facilitator, jazz-style cheerleader');
  });

  it('uses Rebel for someone whose only circuit is Self-Empowerment, without repeating rebel', () => {
    const chart = chartWith({ channels: [[34, 57]], extraPlanets: [mercury(57)], overrides: { profile: 13 } });
    expect(strongestCircuit(chart)).toBe('Self-Empowerment');
    expect(attractClientsTitle(chart)).toBe('Expert Rebel Builder, jazz-style');
  });

  it('leaves the style off, without throwing, when there is no conscious Mercury', () => {
    const chart = chartWith({ overrides: { profile: 13 } });
    expect(communicationStyle(chart)).toBeNull();
    expect(attractClientsTitle(chart)).toBe('Expert Builder, jazz-style');
  });
});

describe('the title\'s other words, each on its own', () => {
  it('gives the circuit word, the voice and the style word in lower case', () => {
    const shawn = engineChart(shawnsFixture);
    expect([circuitWord(shawn), voiceWord(shawn), communicationStyle(shawn)]).toEqual(['tribal', 'jazz', 'storyteller']);
    const sevilla = engineChart(sevillaFixture);
    expect([circuitWord(sevilla), voiceWord(sevilla)]).toEqual(['storytelling', "rock'n'roll"]);
  });

  it('keeps the style word even when the title leaves it off as a repeat', () => {
    const chart = chartWith({ channels: [[34, 57]], extraPlanets: [mercury(57)], overrides: { profile: 13 } });
    expect(circuitWord(chart)).toBe('rebel');
    expect(communicationStyle(chart)).toBe('rebel');
  });

  it('has no circuit word without a circuit', () => {
    expect(circuitWord(chartWith({ overrides: { type: 4 } }))).toBe('');
  });
});

describe('qualityWord', () => {
  it.each([
    [13, 'expert'], [14, 'trusted'], [24, 'trusted'], [25, 'seductive'], [35, 'seductive'], [36, 'wise'],
    [46, 'trusted'], [41, 'trusted'], [51, 'seductive'], [52, 'seductive'], [62, 'wise'], [63, 'wise'],
  ])('profile %i gives %s', (profile, word) => {
    expect(qualityWord(chartWith({ overrides: { profile } }))).toBe(word);
  });
});

describe('a chart without a profile', () => {
  it('has no quality word and still gets a title', () => {
    const chart = chartWith({ overrides: { profile: undefined as unknown as number } });
    expect(qualityWord(chart)).toBe('');
    expect(attractClientsTitle(chart)).toBe('Builder, jazz-style');
  });
});

describe('circuits', () => {
  it('puts every one of the 36 channels in exactly one circuit', () => {
    const all = Object.values(CIRCUIT_CHANNELS).flat();
    expect(all).toHaveLength(36);
    for (const { gates } of channelStrengths) {
      const pair = [...gates].sort((a, b) => a - b).join('-');
      expect(all.filter(p => p === pair)).toHaveLength(1);
    }
  });

  it('covers gates 1-64 exactly once across the four main circuits', () => {
    const gates = (['Logical Sharing', 'Experiential Sharing', 'Empowerment', 'Support'] as const)
      .flatMap(c => [...new Set(CIRCUIT_CHANNELS[c].flatMap(p => p.split('-').map(Number)))]);
    expect(gates.sort((a, b) => a - b)).toEqual(Array.from({ length: 64 }, (_, i) => i + 1));
  });

  it('ranks by share: 1 of 7 Logical beats 1 of 11 Empowerment', () => {
    const chart = chartWith({ channels: [[24, 61], [18, 58]] });
    expect(strongestCircuit(chart)).toBe('Logical Sharing');
  });

  it('tie-break 1: the tied circuit that defines the Throat wins', () => {
    const chart = chartWith({ channels: [[18, 58], [35, 36]] });
    expect(strongestCircuit(chart)).toBe('Experiential Sharing');
  });

  it('tie-break 1: the Throat circuit wins even when it is not one of those tied', () => {
    const chart = chartWith({ channels: [[18, 58], [9, 52], [30, 41], [29, 46], [21, 45]] });
    expect(strongestCircuit(chart)).toBe('Support');
  });

  it('tie-break 2: more fully conscious channels wins', () => {
    const chart = chartWith({ channels: [[18, 58], [30, 41]], personality: [30, 41], design: [18, 58] });
    expect(strongestCircuit(chart)).toBe('Experiential Sharing');
  });

  it('tie-break 3: the higher share of gates in defined centers wins', () => {
    const chart = chartWith({
      channels: [[18, 58], [30, 41]],
      design: [18, 58, 30, 41],
      overrides: { centers: ALL_DEFINED, gates: [18, 58, 30, 41, 17].map(gate => ({ gate, mode: 0 })) },
    });
    expect(strongestCircuit(chart)).toBe('Logical Sharing');
  });

  it('tie-break 4: Support loses a tie that is still unsettled', () => {
    const chart = chartWith({
      channels: [[32, 54], [18, 58]],
      design: [32, 54, 18, 58],
      overrides: { centers: ALL_DEFINED, gates: [32, 54, 18, 58].map(gate => ({ gate, mode: 0 })) },
    });
    expect(strongestCircuit(chart)).toBe('Logical Sharing');
  });

  it('lists Self-Empowerment last, after the ranked circuits', () => {
    const chart = chartWith({ channels: [[34, 57], [18, 58]] });
    expect(circuitsOf(chart)).toEqual(['Logical Sharing', 'Self-Empowerment']);
  });
});

describe('consciousMercuryCircuit', () => {
  it('gives the circuit of the conscious Mercury gate', () => {
    expect(consciousMercuryCircuit(chartWith({ extraPlanets: [mercury(17)] }))).toBe('Logical Sharing');
    expect(consciousMercuryCircuit(chartWith({ extraPlanets: [mercury(41)] }))).toBe('Experiential Sharing');
  });

  it('gives Empowerment for gate 57 without a Self-Empowerment channel, Self-Empowerment with one', () => {
    expect(consciousMercuryCircuit(chartWith({ extraPlanets: [mercury(57)] }))).toBe('Empowerment');
    expect(consciousMercuryCircuit(chartWith({ channels: [[34, 57]], extraPlanets: [mercury(57)] }))).toBe('Self-Empowerment');
  });
});

describe('communicationStyle (the title word)', () => {
  it('gives cheerleader for conscious Mercury on gate 57 without a Self-Empowerment channel', () => {
    expect(communicationStyle(chartWith({ extraPlanets: [mercury(57)] }))).toBe('cheerleader');
  });

  it('gives rebel for conscious Mercury on gate 57 with a Self-Empowerment channel', () => {
    expect(communicationStyle(chartWith({ channels: [[34, 57]], extraPlanets: [mercury(57)] }))).toBe('rebel');
  });
});

describe('ageGroup', () => {
  const born = { utc: '1997-06-15T12:00:00Z', timezone: { id: 'UTC', name: 'UTC', offset: 0 } } as BirthTime;

  it.each([
    ['2027-06-14T12:00:00Z', 'under 30'],
    ['2027-06-15T12:00:00Z', '30 to 49'],
    ['2047-06-14T12:00:00Z', '30 to 49'],
    ['2047-06-15T12:00:00Z', '50 and over'],
  ])('on %s is %s', (asOf, group) => {
    expect(ageGroup(born, new Date(asOf))).toBe(group);
  });

  it('is empty without a birth time', () => {
    expect(ageGroup(null, new Date())).toBe('');
  });
});
