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
} from '@/lib/hd-chart/constants';
import { LARGE_CYCLES } from '@/lib/returns';
import { YEARLY_CYCLE_PHASES } from '@/lib/yearly-cycle';
import { SOMETHING_MISSING } from './condition-syntax';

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
  { key: 'yearly_cycle', label: 'Yearly Cycle', values: Object.values(YEARLY_CYCLE_PHASES) },
  { key: 'time_from_birthday', label: 'Time to or from Birthday' },
];
