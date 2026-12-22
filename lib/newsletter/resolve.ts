import { Liquid } from 'liquidjs';
import type { EmailChartData } from '@/lib/hd-chart/parse-for-email';
import { functionToCenterIndex, shortCareerType } from '@/lib/hd-chart/constants';
import { DAYS_PER_MONTH, DAYS_PER_YEAR, formatApproxDuration, formatDuration, getNearestLargeCycle, getNextLargeCycle } from '@/lib/returns';
import { getYearlyCycle } from '@/lib/yearly-cycle';
import { ageGroup } from '@/lib/hd-chart/client-facts';
import type { LiquidSectionMap } from './loader';
import { LIBRARY_URL_VAR, replaceLibraryBlock, replaceLibraryUrl } from './library-block';
import { SHARE_URL_VAR, replaceShareUrl } from './share';
import { LOCAL_URL_VAR, replaceLocalUrl } from './local-link';
import { YEAR_AHEAD_URL_VAR, replaceYearAheadUrl } from './year-ahead-link';
import { replaceLeadMagnetCards } from './lead-magnet-card';
import { replaceIssueLinks } from './issue-link';
import { boxConditionalSections, boxJustForYouBlocks } from './just-for-you';
import type { NewsletterEngagementFlags } from '@/lib/db';

// =============================================================================
// Engagement data for Liquid template conditionals
// =============================================================================

/**
 * Per-subscriber email engagement data passed into the Liquid rendering pipeline.
 * Used to populate `newsletter_N.delivered`, `newsletter_N.opened`, `newsletter_N.clicked`
 * boolean flags in the template context.
 */
export interface EngagementData {
  newsletters: Map<number, NewsletterEngagementFlags>;
}

/**
 * Build Liquid context entries from engagement data.
 *
 * For each newsletter the subscriber has interacted with, creates a nested object:
 *   newsletter_7: { delivered: true, opened: true, clicked: false }
 *
 * Missing newsletters are absent from the context — Liquid treats undefined
 * property access as falsy, so `{% if newsletter_99.opened %}` correctly
 * evaluates to false for newsletters that were never sent.
 */
function buildEngagementContext(
  engagement: EngagementData,
): Record<string, { delivered: boolean; opened: boolean; clicked: boolean }> {
  const ctx: Record<string, { delivered: boolean; opened: boolean; clicked: boolean }> = {};
  for (const [num, flags] of engagement.newsletters) {
    ctx[`newsletter_${num}`] = { ...flags };
  }
  return ctx;
}

// =============================================================================
// Contact property registry
// =============================================================================

/**
 * Function (center) name of the top shadow, or '' when there is none.
 * The bridging trait (Bringing Traits/Strengths) has no center, so it is not a function.
 */
function topShadowFunction(chart: EmailChartData): string {
  const fn = chart.topShadow;
  return fn != null && functionToCenterIndex[fn] != null ? fn : '';
}

/**
 * The nearest milestone as of `asOf`: the next one once it is 3.5 years away
 * or less, otherwise the one just passed (see getNearestLargeCycle). Its BG5
 * name ("30 Year"), whether it is "upcoming" or "past", and the time until or
 * since it. Every chart with cycle dates has one. Also the approximate time
 * until the next milestone (the first still ahead; none once all have passed).
 */
function milestoneValues(chart: EmailChartData, asOf: Date) {
  const nearest = getNearestLargeCycle(chart.cycles, asOf);
  // The next milestone is the first still ahead, however far: not always the nearest
  const next = getNextLargeCycle(chart.cycles, asOf);
  return {
    time_to_next_milestone_approx: next ? formatApproxDuration(next.date, asOf) : '',
    nearest_milestone: nearest?.bg5Name ?? '',
    nearest_milestone_timing: nearest ? (nearest.date > asOf ? 'upcoming' : 'past') : '',
    time_to_nearest_milestone: nearest ? formatDuration(nearest.date, asOf) : '',
  };
}

/**
 * The time to or since the nearest milestone as numbers, for the editor's
 * `nearest_milestone_months < 6` conditions: exact days, and the same in
 * average months and years. Absent without a
 * milestone, so no comparison matches.
 */
function milestoneDistances(chart: EmailChartData, asOf: Date): Record<string, number> {
  const nearest = getNearestLargeCycle(chart.cycles, asOf);
  if (!nearest) return {};
  const days = Math.abs(nearest.date.getTime() - asOf.getTime()) / (24 * 60 * 60 * 1000);
  return {
    nearest_milestone_days: days,
    nearest_milestone_months: days / DAYS_PER_MONTH,
    nearest_milestone_years: days / DAYS_PER_YEAR,
  };
}

/**
 * The yearly-cycle phase on the day of `asOf` (see getYearlyCycle), and the
 * time since the birthday (in the month after it) or until the next one, in
 * whole calendar months, then days ("4 months, 3 days").
 * Empty when the chart has no birth and Design times.
 */
function yearlyCycleValues(chart: EmailChartData, asOf: Date) {
  const cycle = getYearlyCycle(chart.birthTime, asOf);
  return {
    yearly_cycle: cycle?.phase ?? '',
    time_from_birthday: cycle?.time ?? '',
  };
}

/**
 * Liquid variables whose value depends on the day (milestone, yearly cycle).
 * They are not shared contact properties: a contact has one value per
 * property, and any later sync (a manual send, a contacts sync, another
 * schedule) would overwrite it before a scheduled broadcast goes out. In a
 * broadcast each becomes a property of the issue instead (see
 * replaceLiquidOutputTags), worked out as of the send time when scheduling.
 */
export const TIME_DEPENDENT_VARS = new Set([
  'nearest_milestone',
  'nearest_milestone_timing',
  'time_to_nearest_milestone',
  'time_to_next_milestone_approx',
  'nearest_milestone_days',
  'nearest_milestone_months',
  'nearest_milestone_years',
  'yearly_cycle',
  'time_from_birthday',
  'age_group',
]);

/**
 * Contact property registry for {{{contact.key}}} template variables in newsletter markdown.
 *
 * Each key becomes a Resend contact property (synced before newsletter sends)
 * and a web-resolvable template variable. To add a new property, just add a new entry here.
 *
 * Values are extracted from the subscriber's parsed chart data. Values that
 * change with the day don't belong here (see TIME_DEPENDENT_VARS).
 */
const contactProperties: Record<string, (chart: EmailChartData) => string> = {
  career_type:                 chart => chart.careerDesign,
  career_type_short:           chart => shortCareerType(chart.careerDesign),
  type:                        chart => chart.type,
  strategy:                    chart => chart.strategy,
  inner_authority:             chart => chart.innerAuthority,
  inner_authority_description: chart => chart.innerAuthorityDescription,
  signature_theme:             chart => chart.signatureTheme,
  signature_theme_adjective:   chart => chart.signatureThemeAdjective,
  not_self_theme:              chart => chart.notSelfTheme,
  not_self_theme_adjective:    chart => chart.notSelfThemeAdjective,
  decision_making_strategy:    chart => chart.decisionMakingStrategy,
  authority_short:             chart => chart.innerAuthorityShortName,
  top_shadow:                  chart => chart.topShadowName ?? '',
  top_shadow_description:      chart => chart.topShadowDescription ?? '',
  top_shadow_verb:             chart => chart.topShadowVerb ?? '',
  top_shadow_function:         topShadowFunction,
  quality_conscious:           chart => chart.qualityConscious?.toString() ?? '',
  quality_conscious_name:      chart => chart.qualityConsciousName ?? '',
  quality_unconscious:         chart => chart.qualityUnconscious?.toString() ?? '',
  quality_unconscious_name:    chart => chart.qualityUnconsciousName ?? '',
  conscious_mercury_trait:     chart => chart.consciousMercuryTrait ?? '',
  throat_voices:               chart => chart.throatVoices.join(', '),
  conscious_mercury_gate:      chart => chart.consciousMercuryGate,
  // "How you're designed to attract clients" (lib/hd-chart/client-facts.ts);
  // lc_ marks Shawn's own terms
  lc_quality_type:             chart => chart.qualityWord,
  lc_circuit_type:             chart => chart.circuitWord,
  lc_voice:                    chart => chart.voiceWord,
  lc_communication_type:       chart => chart.styleWord,
  conscious_mercury_circuit:   chart => chart.consciousMercuryCircuit,
  strongest_circuit:           chart => chart.strongestCircuit,
  circuits:                    chart => chart.circuits.join(', '),
  top_shadows:                 chart => chart.topShadows.join(', '),
  missing_piece:               chart => chart.missingPiece,
  missing_piece_split:         chart => chart.missingPieceSplit,
  strength_names:              chart => chart.strengthNames,
  definition_type:             chart => chart.definitionType,
};

export default contactProperties;

// =============================================================================
// Contact property value extraction
// =============================================================================

/**
 * Run all contact property extractors against a chart, returning a flat
 * key→value map. Used for both Resend contact sync and web preview rendering.
 */
export function buildContactPropertyValues(
  chart: EmailChartData,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, extract] of Object.entries(contactProperties)) {
    values[key] = extract(chart);
  }
  return values;
}

// =============================================================================
// Contact variable resolution ({{{contact.key}}})
// =============================================================================

/**
 * Regex matching {{{contact.key}}} and {{{contact.key|fallback}}}.
 *
 * Triple braces are Resend's native contact property syntax. In newsletter
 * sends via the Resend Broadcast API, Resend resolves them at send time.
 * For web rendering and admin preview, we resolve them here from chart data.
 */
const CONTACT_VAR_RE = /\{\{\{contact\.([a-z_]+)(?:\|([^}]*))?\}\}\}/g;

export { CONTACT_VAR_RE };

/**
 * Replace {{{contact.key}}} and {{{contact.key|fallback}}} in text.
 *
 * - When `chart` is provided: resolves known registry properties from the chart,
 *   leaves unknown patterns as-is (for Resend to handle at send time).
 * - When `chart` is null: uses the fallback value if present, otherwise empty string.
 */
export function resolveContactVars(
  text: string,
  chart: EmailChartData | null,
): string {
  return text.replace(CONTACT_VAR_RE, (match, key: string, fallback?: string) => {
    if (chart === null) {
      return fallback ?? '';
    }

    const extract = contactProperties[key];
    if (!extract) {
      // Unknown property — leave as-is for Resend to resolve
      return match;
    }

    return extract(chart);
  });
}

// =============================================================================
// Liquid template engine
// =============================================================================

/**
 * Liquid template engine for newsletter conditional blocks and output tags.
 *
 * Newsletters can contain:
 * - Liquid conditionals: {% if career_type == "Builder" %} etc.
 * - Liquid output tags: {{ strategy }}, {{ inner_authority }} etc.
 * - Resend contact vars: {{{contact.strategy}}}, {{{FIRST_NAME|there}}} etc.
 *
 * For Resend Broadcast API delivery, conditionals must be pre-rendered into
 * contact properties (since the Broadcast API can't run per-subscriber logic
 * at send time). Output tags are converted to Resend contact property syntax
 * so Resend resolves them at send time.
 *
 * Pipeline:
 * 1. extractDynamicSections() splits HTML into static + dynamic segments
 *    (handles both {% if %} blocks and {{ var | filter }} output tags)
 * 2. replaceLiquidOutputTags() converts {{ var }} to {{{contact.var}}} or derived properties
 * 3. renderDynamicSection() runs Liquid on extracted HTML for one subscriber
 * 4. buildDynamicContactProperties() returns all properties for one subscriber
 */

const engine = new Liquid();

/**
 * Strip plain `<span>` wrappers from Liquid tags.
 *
 * The TipTap editor's `renderToReactEmail()` wraps each Liquid tag in a
 * `<span>` element (no attributes). This prevents regex-based extraction
 * because `{% if %}...{% endif %}` blocks span multiple `<span>` wrappers.
 *
 * Only unwraps plain `<span>` elements (no class, style, or other attributes)
 * — these are exclusively produced by the editor serializer.
 *
 * Handles both `{% %}` control tags and `{{ }}` output tags.
 */
function unwrapLiquidSpans(html: string): string {
  // Match <span> wrapping a Liquid tag: <span>{% ... %}</span> or <span>{{ ... }}</span>
  // The span must have no attributes (just <span>, not <span class="...">)
  return html.replace(
    /<span>(\s*(?:\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\})\s*)<\/span>/g,
    '$1',
  );
}

/**
 * Regex that matches a contiguous block of Liquid conditional logic.
 *
 * Matches from the first {% if ... %} through matching {% endif %},
 * including any {% elsif %} or {% else %} branches in between.
 * Handles the common pattern of multiple {% elsif %} blocks.
 *
 * No line-boundary anchors — after span unwrapping, Liquid blocks may
 * appear inline rather than on their own lines.
 *
 * Does NOT handle nested {% if %} — not needed for our newsletter templates.
 */
const LIQUID_BLOCK_RE =
  /\{%[-\s]*if\b[\s\S]*?\{%[-\s]*endif\s*[-]?%\}/g;

/**
 * Regex matching Liquid output tags: {{ var }}, {{ var | filter }}, {{ var | filter: arg }}.
 * Captures the variable name and optional filter portion.
 * Does NOT match triple-brace Resend syntax ({{{...}}}).
 */
const LIQUID_OUTPUT_RE = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:\|\s*([^}]+?))?\s*\}\}/g;

/**
 * Resend default identity fields — maps variable names (both lowercase editor
 * names and legacy uppercase names) to the Resend field name.
 */
const RESEND_IDENTITY_MAP: Record<string, string> = {
  first_name: 'FIRST_NAME',
  last_name: 'LAST_NAME',
  email: 'EMAIL',
  FIRST_NAME: 'FIRST_NAME',
  LAST_NAME: 'LAST_NAME',
  EMAIL: 'EMAIL',
};

/**
 * Template variables handled by replaceVars() in the rendering pipeline.
 * These must NOT be converted to Resend contact property syntax.
 */
const TEMPLATE_VARS = new Set(['firstName', 'appUrl', 'chartUrl', LIBRARY_URL_VAR, SHARE_URL_VAR, LOCAL_URL_VAR, YEAR_AHEAD_URL_VAR]);

/** Known contact property keys from the registry. */
const KNOWN_CONTACT_KEYS = new Set(Object.keys(contactProperties));

/** Check whether content contains any Liquid conditional blocks. */
export function hasLiquidConditionals(content: string): boolean {
  return /\{%[-\s]*if\b/.test(content);
}

/**
 * Check whether content contains Liquid output tags ({{ var }}).
 * Excludes template variables handled by replaceVars().
 */
export function hasLiquidOutputTags(content: string): boolean {
  const re = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:\|[^}]*)?\s*\}\}/g;
  let match;
  while ((match = re.exec(content)) !== null) {
    const varName = match[1];
    if (!TEMPLATE_VARS.has(varName)) return true;
  }
  return false;
}

/**
 * A derived contact property created from a Liquid filter chain.
 *
 * When a Liquid output tag has filters (e.g. `{{ career_type | capitalize }}`),
 * the filter can't be evaluated by Resend at send time. Instead, the value is
 * pre-computed per subscriber and stored as a named contact property.
 */
export interface DerivedProperty {
  /** Resend contact property key, e.g. "career_type_capitalized" */
  propertyKey: string;
  /** Base variable name from the Liquid tag, e.g. "career_type" */
  baseVar: string;
  /** Liquid filter name (minus default:), e.g. "capitalize"; '' for none (a time-dependent variable) */
  filter: string;
}

/** A dynamic section extracted from newsletter HTML. */
export interface DynamicSection {
  /** 0-indexed position in the split result */
  index: number;
  /** The raw Liquid+HTML source for this section */
  source: string;
  /** Contact property key: n{id}_NN_sN */
  propertyKey: string;
}

export interface ExtractionResult {
  /** The Resend Broadcast API template with dynamic sections replaced by {{{contact.key}}} */
  broadcastTemplate: string;
  /** The dynamic sections that need per-subscriber rendering */
  sections: DynamicSection[];
  /** Derived properties that need per-subscriber pre-computation */
  derivedProperties: DerivedProperty[];
  /** Updated section map (for persistence) */
  sectionMap: LiquidSectionMap;
}

/**
 * Parse a Liquid filter chain string into its components.
 *
 * Examples:
 *   "default: 'there'"           → { defaultValue: "there", otherFilter: undefined }
 *   "capitalize"                 → { defaultValue: undefined, otherFilter: "capitalize" }
 *   "default: 'there' | capitalize" → { defaultValue: "there", otherFilter: "capitalize" }
 */
function parseFilterChain(filterStr: string): {
  defaultValue: string | undefined;
  otherFilter: string | undefined;
} {
  // Split on pipe to get individual filters
  const parts = filterStr.split('|').map(p => p.trim()).filter(Boolean);

  let defaultValue: string | undefined;
  let otherFilter: string | undefined;

  for (const part of parts) {
    const defaultMatch = part.match(/^default:\s*['"]([^'"]*)['"]\s*$/);
    if (defaultMatch) {
      defaultValue = defaultMatch[1];
    } else {
      otherFilter = part;
    }
  }

  return { defaultValue, otherFilter };
}

/** A fallback value with the tag's filter applied, for Resend's `|fallback` syntax. */
function applyTextFilter(value: string, filter: string): string {
  if (filter === 'capitalize') return value.charAt(0).toUpperCase() + value.slice(1);
  if (filter === 'downcase') return value.toLowerCase();
  return value;
}

/**
 * Replace Liquid output tags with Resend contact property syntax.
 *
 * Filter handling:
 * - No filter: `{{ career_type }}` → `{{{contact.career_type}}}` (no pipe — no default)
 * - `default:` only: `{{ first_name | default: 'there' }}` → `{{{FIRST_NAME|there}}}`
 * - Non-default filter: `{{ career_type | capitalize }}` → `{{{contact.career_type_capitalized}}}`
 *   (value pre-computed per subscriber as a derived contact property)
 * - `default:` + filter: `{{ first_name | default: 'there' | capitalize }}` →
 *   `{{{contact.first_name_capitalized|There}}}` (derived property with capitalized default)
 *
 * - A time-dependent variable (TIME_DEPENDENT_VARS) becomes a property of the
 *   issue, filter or not: `{{ time_from_birthday }}` → `{{{contact.n1_07_time_from_birthday}}}`
 *   (`issuePrefix` = "n1_07"), pre-computed per subscriber as of the send time.
 *
 * Template vars (firstName, appUrl, chartUrl) are left untouched.
 *
 * @returns Updated template, any new dynamic sections, derived properties, and updated section map
 */
export function replaceLiquidOutputTags(
  template: string,
  existingMap: LiquidSectionMap,
  /** The issue's property prefix, n{newsletterId}_{NN} */
  issuePrefix: string,
): { template: string; sections: DynamicSection[]; derivedProperties: DerivedProperty[]; sectionMap: LiquidSectionMap } {
  const sections: DynamicSection[] = [];
  const derivedProperties: DerivedProperty[] = [];
  const { nextIndex } = existingMap;
  const keys = [...existingMap.keys]; // clone to avoid mutating input

  // Track derived property keys already created to avoid duplicates
  const derivedKeysSeen = new Set<string>();

  const replaced = template.replace(LIQUID_OUTPUT_RE, (match, varName: string, filterStr?: string) => {
    // Skip template variables — handled by replaceVars()
    if (TEMPLATE_VARS.has(varName)) return match;

    if (TIME_DEPENDENT_VARS.has(varName)) {
      const { defaultValue, otherFilter } = parseFilterChain(filterStr ?? '');
      const filter = otherFilter ?? '';
      const issueKey = `${issuePrefix}_${varName}${filter ? `_${filter}d` : ''}`;
      if (!derivedKeysSeen.has(issueKey)) {
        derivedKeysSeen.add(issueKey);
        derivedProperties.push({ propertyKey: issueKey, baseVar: varName, filter });
      }
      return defaultValue !== undefined
        ? `{{{contact.${issueKey}|${applyTextFilter(defaultValue, filter)}}}}`
        : `{{{contact.${issueKey}}}}`;
    }

    const resendField = RESEND_IDENTITY_MAP[varName];
    const isContactProp = KNOWN_CONTACT_KEYS.has(varName);

    if (filterStr && filterStr.trim()) {
      const { defaultValue, otherFilter } = parseFilterChain(filterStr);

      if (otherFilter && !defaultValue) {
        // Non-default filter only: derive a contact property
        // e.g. {{ career_type | capitalize }} → {{{contact.career_type_capitalized}}}
        const derivedKey = `${varName}_${otherFilter}d`;
        const baseVar = varName;
        if (!derivedKeysSeen.has(derivedKey)) {
          derivedKeysSeen.add(derivedKey);
          derivedProperties.push({ propertyKey: derivedKey, baseVar, filter: otherFilter });
        }
        return `{{{contact.${derivedKey}}}}`;
      }

      if (otherFilter && defaultValue) {
        // default + filter: derive a contact property with transformed default as fallback
        // e.g. {{ first_name | default: 'there' | capitalize }} →
        //   {{{contact.first_name_capitalized|There}}}
        const derivedKey = `${varName}_${otherFilter}d`;
        const baseVar = varName;
        if (!derivedKeysSeen.has(derivedKey)) {
          derivedKeysSeen.add(derivedKey);
          derivedProperties.push({ propertyKey: derivedKey, baseVar, filter: otherFilter });
        }
        // Apply the filter to the default value for the fallback
        return `{{{contact.${derivedKey}|${applyTextFilter(defaultValue, otherFilter)}}}}`;
      }

      // default: only — use Resend's native fallback syntax
      if (resendField) {
        return `{{{${resendField}|${defaultValue}}}}`;
      }
      if (isContactProp) {
        return `{{{contact.${varName}|${defaultValue}}}}`;
      }
    }

    // No filter — no pipe character in output
    if (resendField) {
      return `{{{${resendField}}}}`;
    }
    if (isContactProp) {
      return `{{{contact.${varName}}}}`;
    }

    // Unknown variable — leave as-is (will be empty after Liquid rendering)
    return match;
  });

  return {
    template: replaced,
    sections,
    derivedProperties,
    sectionMap: { keys, nextIndex },
  };
}

/** The prefix of an issue's contact properties: n{newsletterId}_{NN}, e.g. "n1_07". */
export function issuePropertyPrefix(newsletterId: number, newsletterNumber: number): string {
  return `n${newsletterId}_${String(newsletterNumber).padStart(2, '0')}`;
}

/**
 * Split newsletter HTML into static template + dynamic sections.
 *
 * Static parts stay in the template as-is. Each dynamic section
 * (containing Liquid conditionals or filtered output tags) is extracted
 * and replaced with a Resend contact property placeholder.
 *
 * When an existing map is provided, property keys are reused for sections
 * at the same position. New sections get the next available index.
 *
 * @param html - Newsletter HTML from the visual editor
 * @param newsletterNumber - Newsletter number for property key naming
 * @param existingMap - Optional stored map for stable key assignment
 */
export function extractDynamicSections(
  html: string,
  newsletterNumber: number,
  newsletterId: number,
  existingMap?: LiquidSectionMap | null,
): ExtractionResult {
  // Unwrap <span> wrappers added by TipTap before regex matching
  const unwrapped = unwrapLiquidSpans(html);
  // Decode HTML entities inside Liquid delimiters (e.g. &#x27; → ')
  // so that parseFilterChain sees real quotes, not encoded ones.
  const decoded = normalizeLiquidTags(unwrapped);

  const nlPrefix = issuePropertyPrefix(newsletterId, newsletterNumber);
  const sections: DynamicSection[] = [];

  // Start from existing map state or fresh
  let nextIndex = existingMap?.nextIndex ?? 1;
  const oldKeys = existingMap?.keys ?? [];
  let conditionalIndex = 0;

  // Pass 1: Extract {% if %} conditional blocks
  const afterConditionals = decoded.replace(LIQUID_BLOCK_RE, (match) => {
    let propertyKey: string;

    if (conditionalIndex < oldKeys.length) {
      // Reuse existing key at this position
      propertyKey = oldKeys[conditionalIndex];
    } else {
      // Allocate new key
      propertyKey = `${nlPrefix}_s${nextIndex}`;
      nextIndex++;
    }
    conditionalIndex++;

    sections.push({
      index: conditionalIndex,
      source: match,
      propertyKey,
    });

    return `{{{contact.${propertyKey}}}}`;
  });

  // Build initial map from conditional sections
  const conditionalKeys = sections.map(s => s.propertyKey);

  // Pass 2: Replace simple Liquid output tags ({{ var }}) with Resend syntax
  const currentMap: LiquidSectionMap = {
    keys: conditionalKeys,
    nextIndex,
  };
  const outputResult = replaceLiquidOutputTags(
    afterConditionals,
    currentMap,
    nlPrefix,
  );

  // Merge results
  const allSections = [...sections, ...outputResult.sections];
  const allKeys = outputResult.sectionMap.keys;

  return {
    broadcastTemplate: outputResult.template,
    sections: allSections,
    derivedProperties: outputResult.derivedProperties,
    sectionMap: {
      keys: allKeys,
      nextIndex: outputResult.sectionMap.nextIndex,
    },
  };
}

/**
 * Build a Liquid context object from EmailChartData.
 *
 * Variable names match the contact property registry so both Variable nodes
 * and Conditional nodes reference the same names:
 * - `career_type` = "Builder", "Advisor", etc. (BG5 career design)
 * - `type` = "Generator", "Projector", etc. (traditional HD type)
 * - Boolean flags: `isBuilder`, `isAdvisor`, etc.
 * - Snake_case chart fields: `strategy`, `inner_authority`, etc.
 */
export function buildLiquidContext(
  chart: EmailChartData,
  mode: 'web' | 'email' = 'email',
  engagement?: EngagementData | null,
  /** Time-dependent values (milestone, yearly cycle) are as of this moment */
  asOf: Date = new Date(),
): Record<string, unknown> {
  const ctx: Record<string, unknown> = {
    mode,
    // Written for a known reader; resolveLiquid() says "no" for the web's example version
    personalized: 'yes',
    // Contact property names (snake_case) — canonical names for both nodes
    career_type: chart.careerDesign,
    type: chart.type,
    strategy: chart.strategy,
    inner_authority: chart.innerAuthority,
    inner_authority_description: chart.innerAuthorityDescription,
    signature_theme: chart.signatureTheme,
    signature_theme_adjective: chart.signatureThemeAdjective,
    not_self_theme: chart.notSelfTheme,
    not_self_theme_adjective: chart.notSelfThemeAdjective,
    decision_making_strategy: chart.decisionMakingStrategy,
    authority_short: chart.innerAuthorityShortName,
    top_shadow: chart.topShadowName ?? '',
    top_shadow_description: chart.topShadowDescription ?? '',
    top_shadow_verb: chart.topShadowVerb ?? '',
    top_shadow_function: topShadowFunction(chart),
    quality_conscious: chart.qualityConscious?.toString() ?? '',
    quality_conscious_name: chart.qualityConsciousName ?? '',
    quality_unconscious: chart.qualityUnconscious?.toString() ?? '',
    quality_unconscious_name: chart.qualityUnconsciousName ?? '',
    conscious_mercury_trait: chart.consciousMercuryTrait ?? '',
    throat_voices: chart.throatVoices.join(', '),
    ...buildContactPropertyValues(chart),
    ...milestoneValues(chart, asOf),
    ...milestoneDistances(chart, asOf),
    ...yearlyCycleValues(chart, asOf),
    age_group: ageGroup(chart.birthTime, asOf),

    // Both quality names, for `{% if qualities contains "Influencer" %}`
    // (true whether the quality is conscious or unconscious)
    qualities: [chart.qualityConsciousName, chart.qualityUnconsciousName].filter(name => name !== null),

    // Every shadow name, for `{% if shadows contains "Overcompensating" %}`
    shadows: chart.shadows,

    // Function names by center status, for the editor's Definition
    // condition: `{% if defined_functions contains "Willpower" %}`
    defined_functions: chart.definedFunctions,
    undefined_functions: chart.undefinedFunctions,
    open_functions: chart.openFunctions,

    // Strengths (defined channels) and the Throat, for conditions such as
    // `{% if conscious_throat_connections contains "Willpower" %}`. Lists are
    // exact-match: throat_voice_list contains "I know" doesn't match "I know I can try".
    strengths: chart.strengths,
    conscious_strengths: chart.consciousStrengths,
    unconscious_strengths: chart.unconsciousStrengths,
    throat_connections: chart.throatConnections,
    conscious_throat_connections: chart.consciousThroatConnections,
    unconscious_throat_connections: chart.unconsciousThroatConnections,
    motors_to_throat: chart.motorsToThroat,
    strength_themes: chart.strengthThemes,
    throat_voice_list: chart.throatVoices,

    // Lists for "How you're designed to attract clients": circuit_list
    // ("Logical Sharing", …), other_circuit_list (all but the strongest and
    // Self-Empowerment) and top_shadow_list (the first two of `shadows`)
    circuit_list: chart.circuits,
    other_circuit_list: chart.otherCircuits,
    top_shadow_list: chart.topShadows,

    // Boolean flags
    isBuilder: chart.isGenerator,
    isClassicBuilder: chart.isPureGenerator,
    isExpressBuilder: chart.isManifestingGenerator,
    isInitiator: chart.isManifestor,
    isAdvisor: chart.isProjector,
    isEvaluator: chart.isReflector,
    isEmotional: chart.isEmotionalAuthority,
  };

  // Newsletter engagement flags (newsletter_7.opened, newsletter_7.delivered, etc.)
  if (engagement) {
    Object.assign(ctx, buildEngagementContext(engagement));
  }

  return ctx;
}

/**
 * Normalize Liquid tags ({{ }} and {% %}) in editor HTML before parsing.
 *
 * - Decode HTML entities. The TipTap editor encodes characters like `'` as
 *   `&#x27;` in its HTML output. This is correct for HTML content but breaks
 *   Liquid parsing — e.g. `{{ name | default: &#x27;there&#x27; }}` is invalid.
 * - Collapse whitespace runs to a single space. composeReactEmail() pretty-prints
 *   its HTML and wraps long lines, even inside a tag's quoted values, so
 *   `"Blaming yourself for something missing"` arrives as
 *   `"Blaming yourself for something\n      missing"` and would never match.
 *
 * Only touches Liquid tags to avoid altering surrounding HTML.
 */
const HTML_ENTITY_MAP: Record<string, string> = {
  '&#x27;': "'",
  '&#39;': "'",
  '&apos;': "'",
  '&#x22;': '"',
  '&#34;': '"',
  '&quot;': '"',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
};
const HTML_ENTITY_RE = /&#x27;|&#39;|&apos;|&#x22;|&#34;|&quot;|&amp;|&lt;|&gt;/g;

function normalizeLiquidTags(html: string): string {
  // Match both {{ ... }} output tags and {% ... %} control tags
  return html.replace(
    /(\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\})/g,
    (tag) => tag
      .replace(HTML_ENTITY_RE, (entity) => HTML_ENTITY_MAP[entity] ?? entity)
      .replace(/\s+/g, ' '),
  );
}

/**
 * Wrap template-variable tags (TEMPLATE_VARS, e.g. `{{library_url}}`) in
 * `{% raw %}` so the Liquid engine passes them through untouched. Liquid
 * renders an unknown variable as empty, which would blank them before
 * replaceVars()/replaceLibraryUrl() run. Only for text about to be rendered
 * by the engine — elsewhere the raw tags would end up in the output.
 */
function protectTemplateVars(html: string): string {
  return html.replace(LIQUID_OUTPUT_RE, (match, varName: string, filters?: string) =>
    TEMPLATE_VARS.has(varName) && !filters ? `{% raw %}${match}{% endraw %}` : match,
  );
}

/**
 * Wrap output tags for chart variables (e.g. `{{ authority_short }}`) in a
 * `<mark class="sample-value">` so web readers can see which words come from
 * the chart. Identity and template variables are left alone.
 *
 * Assumes output tags never appear inside HTML attributes — a wrapped tag
 * there would produce broken markup.
 */
function highlightChartOutputTags(html: string): string {
  return html.replace(LIQUID_OUTPUT_RE, (match, varName: string) =>
    KNOWN_CONTACT_KEYS.has(varName) || TIME_DEPENDENT_VARS.has(varName)
      ? `<mark class="sample-value">${match}</mark>`
      : match,
  );
}

/**
 * Resolve Liquid conditionals and output tags in HTML.
 *
 * This is the single code path for all Liquid processing — used by:
 * - Web rendering (lib/newsletter/web.ts)
 * - Email rendering (lib/newsletter/email-loader.ts)
 * - Admin editor preview (via /api/admin/newsletters/preview)
 *
 * If the HTML contains no Liquid tags, returns it unchanged.
 */
export async function resolveLiquid(
  html: string,
  options?: {
    chart?: EmailChartData | null;
    mode?: 'web' | 'email';
    firstName?: string;
    lastName?: string;
    email?: string;
    engagement?: EngagementData | null;
    /** Wrap chart-variable output in `<mark class="sample-value">` (sample-chart web view) */
    highlightChartValues?: boolean;
    /** Time-dependent values are as of this moment (default: now) */
    asOf?: Date;
    /**
     * Box each if-then section in "Just for you" (default true). Off for lead
     * magnets: the whole page is written for the reader.
     */
    boxConditionals?: boolean;
  },
): Promise<string> {
  if (!hasLiquidConditionals(html) && !hasLiquidOutputTags(html)) {
    return html;
  }

  const ctx: Record<string, unknown> = options?.chart
    ? buildLiquidContext(options.chart, options?.mode ?? 'email', options?.engagement, options?.asOf)
    : { mode: (options?.mode ?? 'email') as string };

  // If no chart but engagement is provided, still add engagement flags
  if (!options?.chart && options?.engagement) {
    Object.assign(ctx, buildEngagementContext(options.engagement));
  }

  // Every email is written for its reader; the web only when it has the
  // reader's own chart (not the sample chart the example version uses)
  const personalized = (options?.mode ?? 'email') === 'email'
    || (Boolean(options?.chart) && !options?.highlightChartValues);
  ctx.personalized = personalized ? 'yes' : 'no';

  // Identity fields for Variable node output tags (e.g. {{ first_name | default: 'there' }})
  if (options?.firstName !== undefined) {
    ctx.first_name = options.firstName;
    ctx.FIRST_NAME = options.firstName;
  }
  if (options?.lastName !== undefined) {
    ctx.last_name = options.lastName;
    ctx.LAST_NAME = options.lastName;
  }
  if (options?.email !== undefined) {
    ctx.email = options.email;
    ctx.EMAIL = options.email;
  }

  // The TipTap editor encodes quotes as &#x27; when serializing to HTML.
  // Liquid can't parse HTML entities inside its tags, so decode them first.
  // Only decode inside Liquid delimiters ({{ }}, {% %}) to avoid altering
  // the surrounding HTML.
  const normalized = normalizeLiquidTags(html);
  const decoded = protectTemplateVars(
    options?.boxConditionals === false ? normalized : boxConditionalSections(normalized, options?.mode ?? 'email'),
  );
  const template = options?.highlightChartValues ? highlightChartOutputTags(decoded) : decoded;

  return engine.parseAndRender(template, ctx);
}

/**
 * Render a single dynamic section for one subscriber.
 *
 * Runs Liquid engine to resolve conditionals in the extracted HTML section.
 *
 * @returns HTML string for this section, or empty string if the subscriber
 *          doesn't match any conditional branch.
 */
export async function renderDynamicSection(
  sectionHtml: string,
  chart: EmailChartData,
  engagement?: EngagementData | null,
  asOf?: Date,
): Promise<string> {
  const context = buildLiquidContext(chart, 'email', engagement, asOf);
  const decoded = protectTemplateVars(boxConditionalSections(normalizeLiquidTags(sectionHtml), 'email'));
  const resolved = await engine.parseAndRender(decoded, context);

  // If all conditionals resolved to empty, skip rendering
  return resolved.trim();
}

/**
 * Build all dynamic contact properties for one subscriber.
 *
 * For each dynamic section in the newsletter, runs Liquid and returns
 * a map of property keys to rendered HTML values.
 *
 * @returns Record<string, string> — keys are property names (e.g. "n1_07_s1"),
 *          values are rendered HTML. Empty sections produce empty string values.
 */
export async function buildDynamicContactProperties(
  html: string,
  chart: EmailChartData,
  newsletterNumber: number,
  newsletterId: number,
  existingMap?: LiquidSectionMap | null,
  engagement?: EngagementData | null,
  /** Time-dependent values are as of this moment: the send time when scheduling */
  asOf?: Date,
): Promise<Record<string, string>> {
  const { sections } = extractDynamicSections(html, newsletterNumber, newsletterId, existingMap);
  const properties: Record<string, string> = {};

  for (const section of sections) {
    properties[section.propertyKey] = await renderDynamicSection(
      section.source,
      chart,
      engagement,
      asOf,
    );
  }

  return properties;
}

/**
 * Compute derived contact property values for one subscriber.
 *
 * For each derived property (created from Liquid filters like `capitalize`),
 * runs the filter against the subscriber's actual data using the Liquid engine.
 *
 * Example: `{{ career_type | capitalize }}` with career_type="advisor" produces
 * `{ career_type_capitalized: "Advisor" }`.
 */
export async function computeDerivedPropertyValues(
  derivedProperties: DerivedProperty[],
  chart: EmailChartData,
  firstName?: string,
  lastName?: string,
  email?: string,
  /** Time-dependent values are as of this moment: the send time when scheduling */
  asOf?: Date,
): Promise<Record<string, string>> {
  if (derivedProperties.length === 0) return {};

  const ctx = buildLiquidContext(chart, 'email', null, asOf);

  // Add identity fields
  if (firstName !== undefined) {
    ctx.first_name = firstName;
    ctx.FIRST_NAME = firstName;
  }
  if (lastName !== undefined) {
    ctx.last_name = lastName;
    ctx.LAST_NAME = lastName;
  }
  if (email !== undefined) {
    ctx.email = email;
    ctx.EMAIL = email;
  }

  const result: Record<string, string> = {};

  for (const dp of derivedProperties) {
    // Build a Liquid template that applies the filter (if any) to the base variable
    const liquidTemplate = dp.filter ? `{{ ${dp.baseVar} | ${dp.filter} }}` : `{{ ${dp.baseVar} }}`;
    const value = await engine.parseAndRender(liquidTemplate, ctx);
    result[dp.propertyKey] = value.trim();
  }

  return result;
}

// =============================================================================
// Relative link resolution
// =============================================================================

/**
 * Resolve `<a>` tags marked with `data-relative="true"` into full subscriber
 * chart-page URLs. If no subscriberId is available the `<a>` tag is stripped,
 * leaving just the link text.
 *
 * Attribute order in HTML is unpredictable, so we match any `<a>` containing
 * the data-relative attribute regardless of where it appears relative to href.
 */
export function resolveRelativeLinks(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
): string {
  const appUrl = process.env.APP_URL ?? 'https://www.livecorrectly.com';

  // Match <a ...data-relative="true"...>text</a> — attribute order varies
  return html.replace(
    /<a\b([^>]*?\bdata-relative="true"[^>]*)>([\s\S]*?)<\/a\s*>/gi,
    (_match, attrs: string, text: string) => {
      if (!subscriberId) return text;

      // Extract href value
      const hrefMatch = attrs.match(/\bhref="([^"]*)"/);
      if (!hrefMatch) return text;
      const path = hrefMatch[1];

      const url = `${appUrl}/see-your-design/${subscriberId}${path}?utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`;

      // Rebuild attrs: replace href with resolved URL and strip data-relative
      const newAttrs = attrs
        .replace(/\bhref="[^"]*"/, `href="${url}"`)
        .replace(/\s*\bdata-relative="true"/, '');

      return `<a${newAttrs}>${text}</a>`;
    },
  );
}

// =============================================================================
// Orchestrator — single entry point for the resolution pipeline
// =============================================================================

/**
 * Resolve newsletter HTML through the full pipeline:
 * 1. Resolve Liquid conditionals and output tags
 * 2. Resolve {{{contact.key}}} variables
 * 3. Resolve data-relative links, links to other issues, {{library_url}},
 *    {{share_url}} and the library block
 *
 * This replaces the duplicated 3-step pipeline in web.ts and preview/route.ts.
 */
export async function resolveNewsletterHtml(
  html: string,
  options: {
    chart?: EmailChartData | null;
    firstName?: string;
    lastName?: string;
    email?: string;
    subscriberId?: string;
    newsletterNumber?: number;
    /** The issue's web slug, for {{share_url}} (absent → shares the newsletter index) */
    slug?: string | null;
    mode?: 'web' | 'email';
    engagement?: EngagementData | null;
    highlightChartValues?: boolean;
    /** Time-dependent values are as of this moment (default: now) */
    asOf?: Date;
    /** See resolveLiquid() */
    boxConditionals?: boolean;
  },
): Promise<string> {
  let result = await resolveLiquid(html, {
    chart: options.chart,
    mode: options.mode,
    firstName: options.firstName,
    lastName: options.lastName,
    email: options.email,
    engagement: options.engagement,
    highlightChartValues: options.highlightChartValues,
    asOf: options.asOf,
    boxConditionals: options.boxConditionals,
  });

  result = resolveContactVars(result, options.chart ?? null);

  result = resolveRelativeLinks(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
  );

  result = replaceIssueLinks(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  result = replaceLibraryUrl(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  result = replaceLocalUrl(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  result = replaceYearAheadUrl(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  result = replaceShareUrl(result, {
    slug: options.slug ?? null,
    newsletterNumber: options.newsletterNumber ?? 0,
  });

  result = replaceLibraryBlock(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  result = replaceLeadMagnetCards(
    result,
    options.subscriberId,
    options.newsletterNumber ?? 0,
    options.mode ?? 'email',
  );

  return boxJustForYouBlocks(result, options.mode ?? 'email');
}
