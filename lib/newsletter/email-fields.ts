/**
 * Shared field definitions for the newsletter editor's Variable and Conditional nodes.
 * Each field maps to a contact property name used in buildLiquidContext (resolve.ts).
 *
 * Fields with `values` get a dropdown in the conditional value picker;
 * fields without `values` get a free-text input.
 */

import {
  innerAuthorityTypes,
  innerAuthorityDescriptions,
  innerAuthorityShortNames,
  strategies,
  signatureThemes,
  signatureThemeAdjectives,
  notSelfThemes,
  notSelfThemeAdjectives,
  shadowNames,
  functionToCenterIndex,
  shadowDescriptions,
  shadowVerbs,
  bridgeShadowVariants,
  profileLineNames,
  channelStrengths,
  definitions,
  gateTraits,
  shortCareerTypes,
  THROAT_VOICES,
  MOTOR_FUNCTIONS,
} from '@/lib/hd-chart/constants';
import { LARGE_CYCLES } from '@/lib/returns';
import { YEARLY_CYCLE_PHASES } from '@/lib/yearly-cycle';
import { SOMETHING_MISSING } from './condition-syntax';
import { AGE_GROUPS, CIRCUIT_NAMES, CIRCUIT_WORDS, COMMUNICATION_STYLES, QUALITY_WORDS, VOICE_WORDS } from '@/lib/hd-chart/client-facts';

/** Deduplicate an indexed array into unique values (preserving order). */
const unique = (arr: readonly string[]) => [...new Set(arr)];

/** Every shadow name a chart can have, including each bridge-shadow split variant. */
export const SHADOW_NAMES = unique([
  ...Object.values(shadowNames),
  ...Object.values(bridgeShadowVariants).map(v => v.name),
]);

/**
 * Top Shadow choices: the bridge shadow's variants collapse into one
 * "Something missing" option (expanded via ANY_VALUES), then each center shadow.
 */
const TOP_SHADOW_VALUES = [
  SOMETHING_MISSING,
  ...Object.entries(shadowNames).filter(([fn]) => functionToCenterIndex[fn] != null).map(([, name]) => name),
];

/** The six quality (profile line) names, in line order. */
export const QUALITY_NAMES = Object.values(profileLineNames);

/** The six quality (profile line) numbers, as the strings conditions compare against. */
const QUALITY_NUMBERS = Object.keys(profileLineNames);

/** The nine center functions (the bridging trait has no center), in priority order. */
export const FUNCTION_NAMES = Object.keys(functionToCenterIndex).filter(fn => functionToCenterIndex[fn] != null);

/** The 36 channel (Strength) names. */
export const STRENGTH_NAMES = channelStrengths.map(c => c.name);

/** Functions a Throat (Communication & Action) can connect to. */
export const THROAT_CONNECTION_NAMES = FUNCTION_NAMES.filter(fn => fn !== 'Communication & Action');

/** The four motor Functions. */
export const MOTOR_NAMES = [...MOTOR_FUNCTIONS];

/** Strength themes (the channels' thematic groups). */
export const STRENGTH_THEME_NAMES = unique(channelStrengths.map(c => c.thematic));

/** The Throat's eleven voices. */
export const THROAT_VOICE_NAMES = THROAT_VOICES.map(v => v.voice);

/** Every Mercury trait a gate can give, sorted. */
export const MERCURY_TRAIT_NAMES = unique(Object.values(gateTraits).map(g => g.trait)).sort();

export interface EmailField {
  key: string;
  label: string;
  /** Predefined value choices. If omitted, the conditional UI renders a text input. */
  values?: string[];
}

export const EMAIL_FIELDS: EmailField[] = [
  { key: 'first_name', label: 'First Name' },
  { key: 'last_name', label: 'Last Name' },
  { key: 'email', label: 'Email' },
  { key: 'career_type', label: 'Career Type', values: ['Builder (any)', 'Classic Builder', 'Express Builder', 'Initiator', 'Advisor', 'Evaluator'] },
  { key: 'career_type_short', label: 'Career Type (shortened)', values: shortCareerTypes },
  { key: 'type', label: 'Type', values: ['Generator (any)', 'Generator', 'Manifesting Generator', 'Manifestor', 'Projector', 'Reflector'] },
  { key: 'strategy', label: 'Strategy', values: unique(strategies) },
  { key: 'inner_authority', label: 'Inner Authority', values: unique(innerAuthorityTypes) },
  { key: 'inner_authority_description', label: 'Inner Authority Description', values: unique(innerAuthorityDescriptions) },
  { key: 'authority_short', label: 'Authority (short)', values: unique(innerAuthorityShortNames) },
  { key: 'signature_theme', label: 'Signature Theme', values: unique(signatureThemes) },
  { key: 'signature_theme_adjective', label: 'Signature Theme (Adjective)', values: unique(signatureThemeAdjectives) },
  { key: 'not_self_theme', label: 'Not-Self Theme', values: unique(notSelfThemes) },
  { key: 'not_self_theme_adjective', label: 'Not-Self Theme (Adjective)', values: unique(notSelfThemeAdjectives) },
  { key: 'top_shadow', label: 'Top Shadow', values: TOP_SHADOW_VALUES },
  { key: 'top_shadow_description', label: 'Top Shadow Description', values: unique(Object.values(shadowDescriptions)) },
  { key: 'top_shadow_verb', label: 'Top Shadow (verb)', values: unique([...Object.values(shadowVerbs), ...Object.values(bridgeShadowVariants).map(v => v.verb)]) },
  { key: 'top_shadow_function', label: 'Top Shadow Function', values: FUNCTION_NAMES },
  { key: 'quality_conscious_name', label: 'Conscious Quality', values: QUALITY_NAMES },
  { key: 'quality_conscious', label: 'Conscious Quality (number)', values: QUALITY_NUMBERS },
  { key: 'quality_unconscious_name', label: 'Unconscious Quality', values: QUALITY_NAMES },
  { key: 'quality_unconscious', label: 'Unconscious Quality (number)', values: QUALITY_NUMBERS },
  { key: 'decision_making_strategy', label: 'Decision-making Strategy' },
  { key: 'nearest_milestone', label: 'Nearest Milestone', values: LARGE_CYCLES.map(c => c.bg5Name) },
  { key: 'nearest_milestone_timing', label: 'Nearest Milestone Timing', values: ['upcoming', 'past'] },
  { key: 'time_to_nearest_milestone', label: 'Time to Nearest Milestone' },
  { key: 'time_to_next_milestone_approx', label: 'Time to Next Milestone (approx.)' },
  { key: 'yearly_cycle', label: 'Yearly Cycle', values: Object.values(YEARLY_CYCLE_PHASES) },
  { key: 'time_from_birthday', label: 'Time to or from Birthday' },
  { key: 'conscious_mercury_trait', label: 'Conscious Mercury Trait', values: MERCURY_TRAIT_NAMES },
  { key: 'throat_voices', label: 'Throat Voices' },
  { key: 'conscious_mercury_gate', label: 'Conscious Mercury Gate' },
  { key: 'strength_names', label: 'Strengths' },
  { key: 'definition_type', label: 'Definition Type', values: [...definitions] },
  // "How you're designed to attract clients" (lib/hd-chart/client-facts.ts); lc_ = Shawn's own terms
  { key: 'lc_quality_type', label: 'Quality Type', values: [...QUALITY_WORDS] },
  { key: 'lc_circuit_type', label: 'Circuit Type', values: [...CIRCUIT_WORDS] },
  { key: 'lc_voice', label: 'Voice', values: [...VOICE_WORDS] },
  { key: 'lc_communication_type', label: 'Communication Type', values: [...COMMUNICATION_STYLES] },
  { key: 'strongest_circuit', label: 'Strongest Circuit', values: [...CIRCUIT_NAMES, 'None'] },
  { key: 'circuits', label: 'Circuits' },
  { key: 'conscious_mercury_circuit', label: 'Conscious Mercury Circuit', values: [...CIRCUIT_NAMES] },
  { key: 'top_shadows', label: 'Top Shadows' },
  { key: 'missing_piece', label: 'Missing Piece' },
  { key: 'missing_piece_split', label: 'Something Missing Kind', values: ['simple', 'wide', 'very wide'] },
  { key: 'age_group', label: 'Age Group', values: [...AGE_GROUPS] },
];

/**
 * Fields that are only ever inserted as text, never tested in an if-then
 * (their list twins, e.g. Circuits / Top Shadows, are the conditions).
 */
export const TEXT_ONLY_FIELDS: ReadonlySet<string> = new Set([
  // Text only: conditions on milestone timing use Time to Nearest Milestone (an amount of days, months or years)
  'time_to_next_milestone_approx',
  'throat_voices',
  'conscious_mercury_gate',
  'strength_names',
  'circuits',
  'top_shadows',
]);
