import { channelStrengths } from '../../lib/hd-chart/constants';
import type { Chart, PlanetActivation } from '../../lib/types/chart';


export function planet(gate: number, activation: number, id = 0): PlanetActivation {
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

export function channelIndex(pair: [number, number]): number {
  const i = channelStrengths.findIndex(
    (c) => c.gates[0] === pair[0] && c.gates[1] === pair[1],
  );
  if (i < 0) throw new Error(`no channel ${pair.join('-')}`);
  return i;
}

export function chartWith(opts: {
  channels?: Array<[number, number]>;
  personality?: number[];
  design?: number[];
  extraPlanets?: PlanetActivation[];
  /** Any other chart fields (type, profile, centers, gates, …), applied last */
  overrides?: Partial<Chart>;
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
    ...opts.overrides,
  };
}

