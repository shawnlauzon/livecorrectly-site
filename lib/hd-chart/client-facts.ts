/**
 * Chart facts for "How you're designed to attract clients": the person's
 * title, their circuits (strongest first), communication style and age group.
 * The rules are Shawn's (docs/superpowers/specs/2026-12-20-attract-clients-handoff.md);
 * the words that use them are written in the newsletter editor.
 */
import type { BirthTime, Chart } from '@/lib/types/chart';
import hdChart from '@/lib/hd-chart';
import { channelStrengths, gateToCenter, THROAT_CENTER_INDEX } from '@/lib/hd-chart/constants';
import { anniversary, dayAt } from '@/lib/yearly-cycle';
import { consciousMercury } from '@/lib/hd-chart/channel-facts';

export type Circuit = 'Logical Sharing' | 'Experiential Sharing' | 'Empowerment' | 'Support';
export type CircuitName = Circuit | 'Self-Empowerment';
/** The title's quality word, in lower case (the title capitalizes it) */
export const QUALITY_WORDS = ['trusted', 'seductive', 'wise', 'expert'] as const;
export type QualityWord = typeof QUALITY_WORDS[number];
export const COMMUNICATION_STYLES = ['explainer', 'storyteller', 'supporter', 'cheerleader', 'rebel'] as const;
export type CommunicationStyle = typeof COMMUNICATION_STYLES[number];
export type AgeGroup = 'under 30' | '30 to 49' | '50 and over';

/** The four circuits, in the order ties are listed (the order itself never decides anything). */
const CIRCUITS: readonly Circuit[] = ['Logical Sharing', 'Experiential Sharing', 'Empowerment', 'Support'];
export const CIRCUIT_NAMES: readonly CircuitName[] = [...CIRCUITS, 'Self-Empowerment'];
export const AGE_GROUPS: readonly AgeGroup[] = ['under 30', '30 to 49', '50 and over'];

/** Strengths (channels) in each circuit, as "low-high" gate pairs. Every one of the 36 is here once. */
export const CIRCUIT_CHANNELS: Record<CircuitName, readonly string[]> = {
  'Logical Sharing': ['4-63', '17-62', '18-58', '16-48', '9-52', '5-15', '7-31'],
  'Experiential Sharing': ['47-64', '11-56', '30-41', '35-36', '29-46', '42-53', '13-33'],
  Empowerment: ['24-61', '23-43', '28-38', '20-57', '39-55', '12-22', '3-60', '2-14', '1-8', '10-34', '25-51'],
  Support: ['32-54', '26-44', '21-45', '37-40', '19-49', '27-50', '6-59'],
  'Self-Empowerment': ['34-57', '10-57', '10-20', '20-34'],
};

/** The title's circuit word, in lower case (the title capitalizes it) */
export const CIRCUIT_WORDS = ['teaching', 'storytelling', 'alchemical', 'tribal', 'rebel'] as const;
export type CircuitWord = typeof CIRCUIT_WORDS[number];
const CIRCUIT_WORD: Record<CircuitName, CircuitWord> = {
  'Logical Sharing': 'teaching',
  'Experiential Sharing': 'storytelling',
  Empowerment: 'alchemical',
  Support: 'tribal',
  'Self-Empowerment': 'rebel',
};

/** The title's voice: a defined Throat is rock'n'roll, an open one jazz */
export const VOICE_WORDS = ["rock'n'roll", 'jazz'] as const;
export type VoiceWord = typeof VOICE_WORDS[number];

const STYLE: Record<Circuit, CommunicationStyle> = {
  'Logical Sharing': 'explainer',
  'Experiential Sharing': 'storyteller',
  Empowerment: 'cheerleader',
  Support: 'supporter',
};

/** chart.type values */
const EVALUATOR = 4;
const INITIATOR = 2;
const ADVISOR = 3;
const CONSCIOUS = 1;
const DEFINED = 2;
/** Gates in both Empowerment and Self-Empowerment */
const SHARED_GATES = [10, 20, 34, 57];

const gatesOf = (pair: string) => pair.split('-').map(Number);
const circuitGates = (c: Circuit) => new Set(CIRCUIT_CHANNELS[c].flatMap(gatesOf));

interface Strength { gates: readonly number[]; circuit: CircuitName }

function strengthsOf(chart: Chart): Strength[] {
  return (chart.channels ?? []).map((index) => {
    const { name, gates } = channelStrengths[index];
    const pair = [...gates].sort((a, b) => a - b).join('-');
    const circuit = CIRCUIT_NAMES.find((c) => CIRCUIT_CHANNELS[c].includes(pair));
    if (!circuit) throw new Error(`No circuit for strength ${name} (${pair})`);
    return { gates, circuit };
  });
}

const isSelfEmpowered = (chart: Chart) => strengthsOf(chart).some((s) => s.circuit === 'Self-Empowerment');

/** The person's circuits, strongest first. Self-Empowerment is left out: it's how they show up, not what they do. */
export function rankCircuits(chart: Chart): Circuit[] {
  const strengths = strengthsOf(chart);
  const consciousGates = new Set(chart.planets.filter((p) => p.activation === CONSCIOUS).map((p) => p.gate));
  const allGates = new Set(chart.gates.map((g) => g.gate));
  const inCircuit = (c: Circuit) => strengths.filter((s) => s.circuit === c);

  const share = (c: Circuit) => inCircuit(c).length / CIRCUIT_CHANNELS[c].length;
  const definesThroat = (c: Circuit) =>
    inCircuit(c).some((s) => s.gates.some((g) => gateToCenter[g] === THROAT_CENTER_INDEX));
  const consciousStrengths = (c: Circuit) =>
    inCircuit(c).filter((s) => s.gates.every((g) => consciousGates.has(g))).length;
  const traitShare = (c: Circuit) => {
    const gates = circuitGates(c);
    return [...gates].filter((g) => allGates.has(g) && chart.centers[gateToCenter[g]] === DEFINED).length / gates.size;
  };
  const best = (from: Circuit[], score: (c: Circuit) => number) => {
    const top = Math.max(...from.map(score));
    return from.filter((c) => score(c) === top);
  };

  const present = CIRCUITS.filter((c) => inCircuit(c).length > 0);
  if (present.length === 0) return [];

  let candidates = best(present, share);
  if (candidates.length > 1) {
    const throat = present.filter(definesThroat);
    const tiedOnThroat = candidates.filter(definesThroat);
    // The circuit that defines the Throat wins a tie, even when it isn't one of those tied
    if (tiedOnThroat.length > 0) candidates = tiedOnThroat;
    else if (throat.length > 0) candidates = best(throat, share);
  }
  if (candidates.length > 1) candidates = best(candidates, consciousStrengths);
  if (candidates.length > 1) candidates = best(candidates, traitShare);
  if (candidates.length > 1) candidates = candidates.filter((c) => c !== 'Support');

  const strongest = candidates[0];
  return [strongest, ...present.filter((c) => c !== strongest).sort((a, b) => share(b) - share(a))];
}

/** Every circuit the person has: ranked, then Self-Empowerment. */
export function circuitsOf(chart: Chart): CircuitName[] {
  return [...rankCircuits(chart), ...(isSelfEmpowered(chart) ? ['Self-Empowerment' as const] : [])];
}

/** The strongest circuit; Self-Empowerment only when it's their only one. */
export function strongestCircuit(chart: Chart): CircuitName | 'None' {
  return circuitsOf(chart)[0] ?? 'None';
}

/**
 * From the profile's two lines: a 4 is trusted, then a 5 seductive, then a 6
 * wise, otherwise (1/3) expert. '' when the chart has no profile.
 */
export function qualityWord(chart: Chart): QualityWord | '' {
  if (!chart.profile) return '';
  const lines = chart.profile.toString().split('').map(Number);
  if (lines.includes(4)) return 'trusted';
  if (lines.includes(5)) return 'seductive';
  if (lines.includes(6)) return 'wise';
  return 'expert';
}

/**
 * The circuit of the conscious Mercury gate. Gates 10, 20, 34 and 57 are
 * Empowerment, or Self-Empowerment when the chart has a Self-Empowerment
 * channel. null when the chart has no conscious Mercury.
 */
export function consciousMercuryCircuit(chart: Chart): CircuitName | null {
  const mercury = consciousMercury(chart);
  if (!mercury) return null;
  if (SHARED_GATES.includes(mercury.gate) && isSelfEmpowered(chart)) return 'Self-Empowerment';
  return CIRCUITS.find((c) => circuitGates(c).has(mercury.gate)) ?? null;
}

/** The title's style word, from consciousMercuryCircuit() (Self-Empowerment is "rebel"). */
export function communicationStyle(chart: Chart): CommunicationStyle | null {
  const circuit = consciousMercuryCircuit(chart);
  if (!circuit) return null;
  return circuit === 'Self-Empowerment' ? 'rebel' : STYLE[circuit];
}

/** The title's circuit word, from the strongest circuit; '' when there is none. */
export function circuitWord(chart: Chart): CircuitWord | '' {
  const strongest = strongestCircuit(chart);
  return strongest === 'None' ? '' : CIRCUIT_WORD[strongest];
}

/** The title's voice word, from the Throat. */
export function voiceWord(chart: Chart): VoiceWord {
  return hdChart(chart).isThroatDefined() ? "rock'n'roll" : 'jazz';
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** e.g. "Seductive Tribal Builder, jazz-style storyteller". "Facilitator" is only ever a title word. */
export function attractClientsTitle(chart: Chart): string {
  const circuit = circuitWord(chart);
  const role = chart.type === EVALUATOR ? 'Facilitator'
    : chart.type === INITIATOR ? 'Initiator'
      : chart.type === ADVISOR ? 'Advisor' : 'Builder';
  const style = communicationStyle(chart);
  // The style is left off when it repeats the circuit word ("Storytelling … storyteller", "Rebel … rebel")
  const repeats = (circuit === 'storytelling' && style === 'storyteller') || (circuit === 'rebel' && style === 'rebel');
  const styleWord = style && !repeats ? ` ${style}` : '';
  return `${[capitalize(qualityWord(chart)), capitalize(circuit), role].filter(Boolean).join(' ')}, ${voiceWord(chart)}-style${styleWord}`;
}

/** Whole years on the calendar day of `asOf`, counted at the birth time zone's offset like the yearly cycle. */
export function ageGroup(birthTime: BirthTime | null, asOf: Date): AgeGroup | '' {
  const birthInstant = new Date(birthTime?.utc ?? '');
  if (isNaN(birthInstant.getTime())) return '';
  const offset = birthTime?.timezone?.offset ?? 0;
  const birth = dayAt(birthInstant, offset);
  const today = dayAt(asOf, offset);
  const year = today.getUTCFullYear();
  const age = year - birth.getUTCFullYear() - (today < anniversary(birth, year) ? 1 : 0);
  return age < 30 ? 'under 30' : age < 50 ? '30 to 49' : '50 and over';
}
