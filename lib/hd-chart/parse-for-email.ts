import type { BirthTime, Chart, ChartRecord, Cycles } from '../types/chart';
import {
  types,
  strategies,
  careerDesigns,
  innerAuthorityTypes,
  innerAuthorityDescriptions,
  innerAuthorityShortNames,
  signatureThemes,
  notSelfThemes,
  signatureThemeAdjectives,
  notSelfThemeAdjectives,
  typeVideos,
  typeButtonGifs,
  strategyVideos,
  innerAuthorityVideos,
  signatureVideos,
  shadowNames,
  shadowVerbs,
  shadowDescriptions,
  bridgeShadowVariants,
  profileLineNames,
  centerIndexToFunction,
  definitions,
  genericMissingPiece,
  isCenterDefined,
  isCenterOpen,
  type CenterStatus
} from './constants';
import hdChart from './index';
import {
  definedStrengths,
  throatConnections,
  motorsToThroat,
  strengthThemes,
  consciousMercuryTrait,
  consciousMercuryGate,
  throatVoices,
} from './channel-facts';
import { hangingGateDescriptions } from '../../emails/content';
import {
  circuitsOf,
  circuitWord,
  communicationStyle,
  consciousMercuryCircuit,
  qualityWord,
  strongestCircuit,
  voiceWord,
  type CircuitWord,
  type CommunicationStyle,
  type QualityWord,
  type VoiceWord,
} from './client-facts';

/**
 * Flat chart data for email templates.
 * Unlike hdChart() which returns closures, this returns plain values
 * so templates can destructure directly.
 */
export interface EmailChartData {
  type: string;
  isGenerator: boolean;
  isPureGenerator: boolean;
  isManifestingGenerator: boolean;
  isManifestor: boolean;
  isProjector: boolean;
  isReflector: boolean;
  careerDesign: string;
  strategy: string;
  innerAuthority: string;
  innerAuthorityDescription: string;
  innerAuthorityShortName: string;
  signatureTheme: string;
  notSelfTheme: string;
  signatureThemeAdjective: string;
  notSelfThemeAdjective: string;
  decisionMakingStrategy: string;
  isEmotionalAuthority: boolean;
  typeVideo: string;
  typeButtonGif: string;
  strategyVideo: string;
  innerAuthorityVideo: string;
  signatureVideo: string;
  /** Function name for the top shadow (e.g. "Willpower", or "Bringing Traits/Strengths" for the bridge shadow), null if no shadows */
  topShadow: string | null;
  /** Names of every shadow on the chart in priority order (e.g. ["Overcompensating", "Losing focus"]) */
  shadows: string[];
  /** Shadow name for the top shadow (e.g. "Overcompensating"), null if no shadows */
  topShadowName: string | null;
  /** Shadow description for the top shadow, null if no shadows */
  topShadowDescription: string | null;
  /** Shadow verb for the top shadow (e.g. "overcompensate"), null if no shadows */
  topShadowVerb: string | null;
  /** Conscious (personality) profile line, 1-6; null if the chart has no profile */
  qualityConscious: number | null;
  /** Name of the conscious quality (e.g. "Influencer"), null if the chart has no profile */
  qualityConsciousName: string | null;
  /** Unconscious (design) profile line, 1-6; null if the chart has no profile */
  qualityUnconscious: number | null;
  /** Name of the unconscious quality (e.g. "Leader"), null if the chart has no profile */
  qualityUnconsciousName: string | null;
  /** Functions (centers) with a complete channel, in center order */
  definedFunctions: string[];
  /** Functions with no complete channel, open ones included */
  undefinedFunctions: string[];
  /** Undefined functions with no gates at all */
  openFunctions: string[];
  /** True when the #1 bridge is a channel+gate far bridge (not a simple hanging gate) */
  hasChannelBridge: boolean;
  bridgeDescriptions: Array<{
    trait: string;
    harmonicTrait: string;
    strength: string;
    description: string;
  }>;
  /** Major-cycle dates from the engine (chart.cycles), or null if the chart has none */
  cycles: Cycles | null;
  /** Birth and Design times from the chart's meta (for the yearly cycle), or null if unknown */
  birthTime: BirthTime | null;
  /** Names of the defined channels (Strengths), each once */
  strengths: string[];
  /** Strengths whose channel has a conscious activation on both gates */
  consciousStrengths: string[];
  /** Strengths that are not fully conscious */
  unconsciousStrengths: string[];
  /** Functions the Throat connects to through a defined channel, each once */
  throatConnections: string[];
  /** Throat connections through a conscious channel */
  consciousThroatConnections: string[];
  /** Throat connections through a channel that is not fully conscious */
  unconsciousThroatConnections: string[];
  /** Motor Functions reachable from the Throat */
  motorsToThroat: string[];
  /** Themes of the defined channels: Empowerment, Sharing, Support */
  strengthThemes: string[];
  /** Voices of every Throat gate the chart activates, in book order */
  throatVoices: string[];
  /** Trait of the conscious Mercury gate, null when none */
  consciousMercuryTrait: string | null;
  /** Conscious Mercury's gate and line, e.g. "62.3"; '' when none */
  consciousMercuryGate: string;
  /** trusted / seductive / wise / expert, from the profile lines; '' without a profile */
  qualityWord: QualityWord | '';
  /** The title's circuit word in lower case (e.g. "tribal"); '' without a circuit */
  circuitWord: CircuitWord | '';
  /** The title's voice: "rock'n'roll" (defined Throat) or "jazz" */
  voiceWord: VoiceWord;
  /** The title's style word (e.g. "storyteller"), kept even where the title leaves it off as a repeat; '' without a conscious Mercury */
  styleWord: CommunicationStyle | '';
  /** Strongest circuit (e.g. "Support"), or "None" */
  strongestCircuit: string;
  /** Every circuit the person has, strongest first, Self-Empowerment last */
  circuits: string[];
  /** circuits minus the strongest and minus Self-Empowerment */
  otherCircuits: string[];
  /** The circuit of the conscious Mercury gate (consciousMercuryCircuit()); '' without a conscious Mercury */
  consciousMercuryCircuit: string;
  /** The first two of `shadows` */
  topShadows: string[];
  /** What the bridge shadow says is missing (bare text); '' without that shadow */
  missingPiece: string;
  /** The bridge shadow's split: simple / wide / very wide; '' without that shadow */
  missingPieceSplit: '' | 'simple' | 'wide' | 'very wide';
  /** Names of the defined channels, joined with ", " */
  strengthNames: string;
  /** none / single / split / triple split / quadruple split */
  definitionType: string;
}

const unique = (items: string[]) => [...new Set(items)];

/** The bridge shadow's split variant, as the editor shows it */
const MISSING_PIECE_SPLIT = { simple: 'simple', wide: 'wide', veryWide: 'very wide' } as const;

/**
 * Parse a raw chart into flat values for email templates.
 * This mirrors the old fractalhumandesign parseChart() function.
 * `birthTime` is the record's `meta.birthData.time`, which lives outside `chart`.
 */
export function parseChartForEmail(chart: Chart, birthTime: BirthTime | null): EmailChartData {
  const typeIndex = chart.type;
  const authorityIndex = chart.authority;

  const decisionMakingStrategy =
    typeIndex === 2
      ? `${innerAuthorityDescriptions[authorityIndex]}, and then ${strategies[typeIndex]}`
      : `${strategies[typeIndex]}, and then ${innerAuthorityDescriptions[authorityIndex]}`;

  const hd = hdChart(chart);
  const shadows = hd.getShadows();
  const topShadow = shadows.length > 0 ? shadows[0] : null;

  // The Bringing Traits/Strengths shadow's wording depends on split width
  // and names the missing piece, so it can't come from the static maps.
  const bridgeShadow = shadows.includes('Bringing Traits/Strengths') ? hd.getBridgeShadow() : null;
  const bridgeWording = bridgeShadow ? bridgeShadowVariants[bridgeShadow.variant] : null;
  const shadowNameList = shadows.map(fn =>
    fn === 'Bringing Traits/Strengths' && bridgeWording ? bridgeWording.name : shadowNames[fn],
  );

  const topShadowName = shadowNameList[0] ?? null;
  let topShadowDescription: string | null = null;
  let topShadowVerb: string | null = null;
  if (topShadow === 'Bringing Traits/Strengths' && bridgeShadow && bridgeWording) {
    topShadowDescription = bridgeWording.describe(bridgeShadow.missingPiece);
    topShadowVerb = bridgeWording.verb;
  } else if (topShadow) {
    topShadowDescription = shadowDescriptions[topShadow] ?? null;
    topShadowVerb = shadowVerbs[topShadow] ?? null;
  }

  // Profile is a two-digit number: conscious line, then unconscious line (46 = 4/6).
  const profileDigits = chart.profile ? chart.profile.toString() : null;
  const qualityConscious = profileDigits ? Number(profileDigits[0]) : null;
  const qualityUnconscious = profileDigits ? Number(profileDigits[1]) : null;

  // Each center's function, grouped by the center's status
  const functionsWhere = (matches: (status: CenterStatus) => boolean) =>
    (chart.centers ?? []).flatMap((status, index) =>
      matches(status as CenterStatus) ? [centerIndexToFunction[index]] : [],
    );

  // Override bridge descriptions with richer prose from hangingGateDescriptions.
  // Uses getAllBridgesSorted() to include both near + far + channel bridges, ranked by priority.
  const rawBridges = hd.getAllBridgesSorted();
  const bridgeDescriptions = rawBridges.map(bridge => {
    // Channel bridges already have their own descriptions from getChannelBridgeDescriptions()
    if (bridge.isChannelBridge) return bridge;

    const hanging = hangingGateDescriptions[bridge.harmonicGate];
    if (!hanging) return bridge;
    const description = typeof hanging === 'string'
      ? hanging
      : hanging[bridge.gate] ?? bridge.description;
    return { ...bridge, description };
  });

  const strengths = definedStrengths(chart);
  const connections = throatConnections(chart);
  const circuits = circuitsOf(chart);
  const strongest = strongestCircuit(chart);

  return {
    type: types[typeIndex],
    isGenerator: typeIndex === 0 || typeIndex === 1,
    isPureGenerator: typeIndex === 0,
    isManifestingGenerator: typeIndex === 1,
    isManifestor: typeIndex === 2,
    isProjector: typeIndex === 3,
    isReflector: typeIndex === 4,
    careerDesign: careerDesigns[typeIndex],
    strategy: strategies[typeIndex],
    innerAuthority: innerAuthorityTypes[authorityIndex],
    innerAuthorityDescription: innerAuthorityDescriptions[authorityIndex],
    innerAuthorityShortName: innerAuthorityShortNames[authorityIndex],
    signatureTheme: signatureThemes[typeIndex],
    notSelfTheme: notSelfThemes[typeIndex],
    signatureThemeAdjective: signatureThemeAdjectives[typeIndex],
    notSelfThemeAdjective: notSelfThemeAdjectives[typeIndex],
    decisionMakingStrategy,
    isEmotionalAuthority: authorityIndex === 0,
    typeVideo: typeVideos[typeIndex],
    typeButtonGif: typeButtonGifs[typeIndex],
    strategyVideo: strategyVideos[typeIndex],
    innerAuthorityVideo: innerAuthorityVideos[authorityIndex],
    signatureVideo: signatureVideos[typeIndex],
    topShadow,
    shadows: shadowNameList,
    topShadowName,
    topShadowDescription: topShadowDescription?.replace(/^./, c => c.toLowerCase()) ?? null,
    topShadowVerb,
    qualityConscious,
    qualityConsciousName: qualityConscious !== null ? profileLineNames[qualityConscious] ?? null : null,
    qualityUnconscious,
    qualityUnconsciousName: qualityUnconscious !== null ? profileLineNames[qualityUnconscious] ?? null : null,
    definedFunctions: functionsWhere(isCenterDefined),
    undefinedFunctions: functionsWhere(status => !isCenterDefined(status)),
    openFunctions: functionsWhere(isCenterOpen),
    hasChannelBridge: !chart.bridges?.bridgingGates?.length
      && !!chart.bridges?.bridgingChannels?.length,
    bridgeDescriptions,
    cycles: chart.cycles ?? null,
    birthTime,
    strengths: unique(strengths.map(s => s.name)),
    consciousStrengths: unique(strengths.filter(s => s.conscious).map(s => s.name)),
    unconsciousStrengths: unique(strengths.filter(s => !s.conscious).map(s => s.name)),
    throatConnections: unique(connections.map(c => c.fn)),
    consciousThroatConnections: unique(connections.filter(c => c.conscious).map(c => c.fn)),
    unconsciousThroatConnections: unique(connections.filter(c => !c.conscious).map(c => c.fn)),
    motorsToThroat: unique(motorsToThroat(chart)),
    strengthThemes: unique(strengthThemes(chart)),
    throatVoices: unique(throatVoices(chart)),
    consciousMercuryTrait: consciousMercuryTrait(chart),
    consciousMercuryGate: consciousMercuryGate(chart),
    qualityWord: qualityWord(chart),
    circuitWord: circuitWord(chart),
    voiceWord: voiceWord(chart),
    styleWord: communicationStyle(chart) ?? '',
    strongestCircuit: strongest,
    circuits,
    otherCircuits: circuits.filter(c => c !== strongest && c !== 'Self-Empowerment'),
    consciousMercuryCircuit: consciousMercuryCircuit(chart) ?? '',
    topShadows: shadowNameList.slice(0, 2),
    missingPiece: bridgeShadow ? bridgeShadow.missingPiece?.text ?? genericMissingPiece : '',
    missingPieceSplit: bridgeShadow ? MISSING_PIECE_SPLIT[bridgeShadow.variant] : '',
    strengthNames: unique(strengths.map(s => s.name)).join(', '),
    definitionType: definitions[chart.definition] ?? '',
  };
}

/** Parse a stored chart record (engine output plus meta, as in `subscribers.chart`). */
export function parseChartRecordForEmail(record: ChartRecord): EmailChartData {
  return parseChartForEmail(record.chart, record.meta?.birthData?.time ?? null);
}
