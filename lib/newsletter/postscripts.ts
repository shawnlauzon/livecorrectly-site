/**
 * Variables (`{{ first_name }}`, `{{ time_from_birthday }}`) in postscripts.
 * Every render path resolves them like the body. In a broadcast, each
 * postscript that uses them becomes a property of the issue
 * (`n<id>_<NN>_ps<N>`) holding that reader's whole postscript, rendered when
 * the issue is scheduled, as of the send time.
 *
 * Conditions (`{% if %}`) are not allowed in postscripts: saving an issue
 * with one is refused. Conditional text belongs in the body.
 */

import {
  hasLiquidConditionals,
  hasLiquidOutputTags,
  issuePropertyPrefix,
  resolveLiquid,
} from './resolve';

export const POSTSCRIPT_CONDITION_ERROR = 'A P.S. can’t use conditions. Put conditional text in the body.';

/** True when the postscript has a condition (`{% if %}`), which postscripts may not use. */
export function postscriptHasCondition(ps: string): boolean {
  return hasLiquidConditionals(ps);
}

/** True when the postscript uses variables (`{{ first_name }}`). */
export function postscriptHasVariables(ps: string): boolean {
  return hasLiquidOutputTags(ps);
}

/** The issue properties a broadcast needs: one per postscript that uses variables, by position. */
export function postscriptProperties(
  rawPs: string[],
  newsletterNumber: number,
  newsletterId: number,
): { propertyKey: string; source: string }[] {
  const prefix = issuePropertyPrefix(newsletterId, newsletterNumber);
  return rawPs.flatMap((ps, i) =>
    postscriptHasVariables(ps) ? [{ propertyKey: `${prefix}_ps${i + 1}`, source: ps.trim() }] : [],
  );
}

/** The postscripts for a broadcast: each one that uses variables is replaced by its issue property. */
export function broadcastPostscripts(rawPs: string[], newsletterNumber: number, newsletterId: number): string[] {
  const prefix = issuePropertyPrefix(newsletterId, newsletterNumber);
  return rawPs.map((ps, i) =>
    postscriptHasVariables(ps) ? `{{{contact.${prefix}_ps${i + 1}}}}` : ps.trim(),
  );
}

/**
 * The postscripts for one reader. `{{firstName}}`-style placeholders are left
 * for the variable step that follows, as in the body.
 */
export function resolvePostscripts(
  rawPs: string[],
  options: Parameters<typeof resolveLiquid>[1],
): Promise<string[]> {
  return Promise.all(rawPs.map(ps => resolveLiquid(ps.trim(), options)));
}
