// Pure facts over a stored chart: defined channels (Strengths), how the Throat
// connects to other Functions, which motors reach it, Mercury's trait and the
// Throat's voices. Reads the engine output; calculates nothing about the chart.

import type { Chart, PlanetActivation } from '../types/chart';
import {
  channelStrengths,
  centerIndexToFunction,
  gateToCenter,
  gateTraits,
  MOTOR_CENTER_INDEXES,
  THROAT_CENTER_INDEX,
  THROAT_VOICES,
} from './constants';

export const MERCURY_PLANET_ID = 5;
const THEME_ORDER = ['Empowerment', 'Sharing', 'Support'];

/** True when both gates of the channel have a black (personality) activation. */
export function isChannelConscious(chart: Chart, channelIndex: number): boolean {
  const channel = channelStrengths[channelIndex];
  if (!channel) return false;
  return channel.gates.every((gate) =>
    chart.planets.some((p) => p.gate === gate && p.activation === 1),
  );
}

/** One entry per defined channel. */
export function definedStrengths(
  chart: Chart,
): Array<{ name: string; conscious: boolean }> {
  return chart.channels.map((index) => ({
    name: channelStrengths[index].name,
    conscious: isChannelConscious(chart, index),
  }));
}

/** One entry per defined channel with exactly one gate on the Throat. */
export function throatConnections(
  chart: Chart,
): Array<{ fn: string; conscious: boolean }> {
  const result: Array<{ fn: string; conscious: boolean }> = [];
  for (const index of chart.channels) {
    const [a, b] = channelStrengths[index].gates;
    const centers = [gateToCenter[a], gateToCenter[b]];
    const onThroat = centers.filter((c) => c === THROAT_CENTER_INDEX).length;
    if (onThroat !== 1) continue;
    const other = centers.find((c) => c !== THROAT_CENTER_INDEX) as number;
    result.push({
      fn: centerIndexToFunction[other],
      conscious: isChannelConscious(chart, index),
    });
  }
  return result;
}

/** Motor Functions reachable from the Throat through defined channels. */
export function motorsToThroat(chart: Chart): string[] {
  const links = new Map<number, Set<number>>();
  const link = (a: number, b: number) => {
    if (!links.has(a)) links.set(a, new Set());
    links.get(a)!.add(b);
  };
  for (const index of chart.channels) {
    const [a, b] = channelStrengths[index].gates;
    const ca = gateToCenter[a];
    const cb = gateToCenter[b];
    link(ca, cb);
    link(cb, ca);
  }

  const reached = new Set<number>([THROAT_CENTER_INDEX]);
  const queue = [THROAT_CENTER_INDEX];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    for (const next of links.get(current) ?? []) {
      if (!reached.has(next)) {
        reached.add(next);
        queue.push(next);
      }
    }
  }
  return MOTOR_CENTER_INDEXES.filter((c) => reached.has(c)).map(
    (c) => centerIndexToFunction[c],
  );
}

/** Unique themes of the defined channels, in Empowerment, Sharing, Support order. */
export function strengthThemes(chart: Chart): string[] {
  const present = new Set(
    chart.channels.map((index) => channelStrengths[index].thematic as string),
  );
  return THEME_ORDER.filter((theme) => present.has(theme));
}

/** The conscious (personality) Mercury activation, or undefined. */
export function consciousMercury(chart: Chart): PlanetActivation | undefined {
  return chart.planets.find((p) => p.id === MERCURY_PLANET_ID && p.activation === 1);
}

/** The conscious Mercury's gate and line, e.g. "62.3", or ''. */
export function consciousMercuryGate(chart: Chart): string {
  const mercury = consciousMercury(chart);
  return mercury ? `${mercury.gate}.${mercury.line}` : '';
}

/** The trait of the conscious (personality) Mercury gate, or null. */
export function consciousMercuryTrait(chart: Chart): string | null {
  const mercury = consciousMercury(chart);
  if (!mercury) return null;
  return gateTraits[mercury.gate]?.trait ?? null;
}

/** Voices for every Throat gate any planet activates, in book order. */
export function throatVoices(chart: Chart): string[] {
  const active = new Set(chart.planets.map((p) => p.gate));
  return THROAT_VOICES.filter(({ gate }) => active.has(gate)).map(
    ({ voice }) => voice,
  );
}
