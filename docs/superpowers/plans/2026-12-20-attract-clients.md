# "How you're designed to attract clients" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the editor fields the "How you're designed to attract clients" lead magnet needs, plus admin links and a hand-run SQL file that inserts the lead magnet with its full Liquid text.

**Architecture:** The rules (title, circuits, style, top shadows, missing piece, age group) are pure functions in `lib/hd-chart/client-facts.ts`. They flow through `parseChartForEmail()` → `buildLiquidContext()` / `contactProperties` and appear in the editor via `EMAIL_FIELDS` and `LIST_FIELDS`. The words go into a `newsletter_issues` lead-magnet row, generated once as TipTap JSON with the editor's own paste converter, and rendered by the existing `/[leadMagnet]` page.

**Tech Stack:** Next.js App Router, TypeScript strict, Vitest, liquidjs, TipTap (`@react-email/editor`), Neon Postgres (raw SQL), pnpm.

**Spec:** `docs/superpowers/specs/2026-12-20-attract-clients-design.md`. Rules and words: `docs/superpowers/specs/2026-12-20-attract-clients-handoff.md` ("the handoff").

## Global Constraints

- Branch `lead-magnets`. **No commits** until Shawn says so: each task ends with "ready to commit" and a proposed message, not a commit. Leave the unrelated uncommitted files alone (`lib/offers.ts`, `tests/offers.test.ts`, `app/(public)/thank-you/`, `public/soulpreneurs/`, `tests/soulpreneur-speaker.test.tsx`, the lead-magnet spec/plan docs).
- `pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, then `pnpm lint` must all pass at the end. Fix any warning you see.
- Shawn's words are copied **verbatim** from the handoff (curly quotes ’ “ ” included). Lines marked `NEW COPY` there are listed for Shawn in the final report.
- **Public repo:** no subscriber names, emails, ids, birth details or charts in code, tests, fixtures, docs or commit messages. Real-subscriber checks run outside the repo (scratchpad) and their output isn't saved in the repo.
- Variable names for Shawn's own terms start with `lc_` (`lc_attract_clients_title`, `lc_quality_word`, `lc_communication_style`). BG5/HD terms don't.
- Visitor-facing text says "shadow", never "hot spot". "Facilitator" appears only in the title; the Career Type stays "Evaluator".
- Read tables from `lib/hd-chart/constants.ts`; never copy them. The engine (`lib/hd-chart/index.ts`) is not changed.
- A text variable and its list twin follow the repo pattern: `throat_voices` (text) / `throat_voice_list` (list).
- No new GA4 events (`lead_magnet_view` covers it). No migrations other than the data file in Task 5. Neon is read-only to Claude: Shawn runs SQL.

## Review Focus

1. **A chart without a conscious Mercury** (engine data gap). Expected: style is empty, the title ends at "-style", and nothing throws. The `/admin` list and the page still render. Test in Task 1.
2. **No missing piece from the engine** when "Something missing" is a top shadow. Expected: `missing_piece` is the engine's fallback "that one missing piece", never empty and never "null". Test in Task 2.
3. **Wide, very wide and quadruple splits.** Expected: "Something missing" counts as a top shadow under the engine's variant name, and a triple split never has it. Test in Task 2.
4. **Saving the inserted lead magnet in the editor without changes.** Expected: no condition is rewritten. Every if-then must parse with `parseCondition()` and compose back to the identical string. Test in Task 5.
5. **No birth time in the record** (`meta.birthData.time` missing). Expected: `age_group` is `''` and the age bullets don't show. Test in Task 2.

---

### Task 1: The rules (`client-facts.ts`)

**Files:**
- Create: `lib/hd-chart/client-facts.ts`
- Test: `tests/hd-chart-client-facts.test.ts`
- Modify: `tests/helpers/chart-with.ts` (optional `overrides?: Partial<Chart>` merged last, if it has no way to set `type`, `profile`, `centers`, `gates`)

**Interfaces:**
- Produces:
  - `type Circuit = 'Logical Sharing' | 'Experiential Sharing' | 'Empowerment' | 'Support'`
  - `type CircuitName = Circuit | 'Self-Empowerment'`
  - `const CIRCUIT_NAMES: readonly CircuitName[]` (that order)
  - `type QualityWord = 'Trusted' | 'Public' | 'Wise' | 'Expert'`
  - `type CommunicationStyle = 'explainer' | 'storyteller' | 'supporter' | 'cheerleader' | 'rebel'`
  - `rankCircuits(chart: Chart): Circuit[]`: strongest first, Self-Empowerment excluded
  - `circuitsOf(chart: Chart): CircuitName[]`: `rankCircuits` plus `'Self-Empowerment'` last when present
  - `strongestCircuit(chart: Chart): CircuitName | 'None'`
  - `qualityWord(chart: Chart): QualityWord`
  - `communicationStyle(chart: Chart): CommunicationStyle | null`: null when there's no conscious Mercury
  - `attractClientsTitle(chart: Chart): string`
  - `type AgeGroup = 'under 30' | '30 to 49' | '50 and over'`
  - `ageGroup(birthTime: BirthTime | null, asOf: Date): AgeGroup | ''`
  - `const AGE_GROUPS: readonly AgeGroup[]`

The rules are the handoff's `index.ts` and its plain-words section. Port `CIRCUIT_CHANNELS` (keyed by these display names), the ranking with its four tie-breaks, `SECOND_WORD`, `STYLE`, the Mercury rule (gates 10/20/34/57 → rebel only with a Self-Empowerment channel) and the title assembly as written there. The two differences:
- a missing conscious Mercury returns `null` and leaves the style off, instead of throwing
- age is worked out by `ageGroup()` (below)

- [ ] **Step 1: Write the failing tests** in `tests/hd-chart-client-facts.test.ts` (fixtures: `tests/fixtures/*.json` are arrays; the record is `[0].chart`, the engine chart `[0].chart.chart`):
  - `attractClientsTitle(shawns)` === `'Public Tribal Builder, jazz-style storyteller'`
  - `attractClientsTitle(sevilla)` === `'Public Storytelling Advisor, rock-style'`
  - all 12 profiles → quality word: 13 Expert, 14 Trusted, 24 Trusted, 25 Public, 35 Public, 36 Wise, 46 Trusted, 41 Trusted, 51 Public, 52 Public, 62 Wise, 63 Wise
  - every `channelStrengths` pair is in exactly one circuit of `CIRCUIT_CHANNELS` (36 total); the four main circuits cover gates 1–64 exactly once
  - one Logical channel (1/7) beats one Empowerment channel (1/11): `strongestCircuit` === `'Logical Sharing'`
  - each tie-break, with a chart that gets as far as that step:
    1. Throat-defining tied circuit wins
    2. a Throat-defining circuit wins **without being tied** (a lower-share Support channel through the Throat beats tied Logical/Experiential)
    3. more fully conscious channels wins
    4. higher defined-gate share wins
    5. still tied → Support loses
  - conscious Mercury on gate 57: `'cheerleader'` without a Self-Empowerment channel, `'rebel'` with `[34, 57]` defined
  - Evaluator (`type: 4`, no channels): title contains `'Facilitator'`, `strongestCircuit` === `'None'`
  - only Self-Empowerment channel → `strongestCircuit` === `'Self-Empowerment'`; with style rebel the title has no trailing style ("…Rebel Builder, rock-style")
  - **Review Focus 1:** no Mercury planet → `communicationStyle` null; the title ends in `-style` and doesn't throw
  - `ageGroup`: a birth on 1997-06-15 with offset 0 → `'under 30'` on 2027-06-14, `'30 to 49'` on 2027-06-15, `'30 to 49'` on 2047-06-14, `'50 and over'` on 2047-06-15; `ageGroup(null, now)` === `''`

- [ ] **Step 2: Run** `pnpm vitest run tests/hd-chart-client-facts.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement** `lib/hd-chart/client-facts.ts` with the interfaces above. For `ageGroup`, export `dayAt` from `lib/yearly-cycle.ts` and count whole years from the birth day (from `birthTime.utc`) to `asOf`, both taken with `dayAt(…, birthTime.timezone?.offset ?? 0)`, the same calendar rule as the yearly cycle.

- [ ] **Step 4: Run** the test again. Expected: PASS. Then run `pnpm test:run`. Expected: all green.

- [ ] **Step 5: Ready to commit.** Proposed: `feat: Attract-clients rules (circuits, style, title, age group)`

### Task 2: Chart data and the Liquid context

**Files:**
- Modify: `lib/hd-chart/parse-for-email.ts`, `lib/newsletter/resolve.ts`, `lib/hd-chart/constants.ts` (export `genericMissingPiece`)
- Test: `tests/attract-clients-context.test.ts`

**Interfaces:**
- Consumes: Task 1's functions.
- Produces: new `EmailChartData` fields:

  | Field | Type |
  |---|---|
  | `attractClientsTitle` | `string` |
  | `qualityWord` | `QualityWord` |
  | `strongestCircuit` | `string` |
  | `circuits` | `string[]` |
  | `otherCircuits` | `string[]` |
  | `communicationStyle` | `string` (`''` when null) |
  | `topShadows` | `string[]` (first two of `shadows`) |
  | `missingPiece` | `string` |
  | `missingPieceSplit` | `'' \| 'simple' \| 'wide' \| 'very wide'` |
  | `strengthNames` | `string` |
  | `definitionType` | `string` (`definitions[chart.definition]`) |
  | `consciousMercuryGate` | `string` (e.g. "62.3", `''` when none) |

  `otherCircuits` = `circuitsOf()` minus the strongest and minus Self-Empowerment. `missingPiece` and `missingPieceSplit` are non-empty exactly when the chart has the bridge shadow (`getShadows()` lists "Bringing Traits/Strengths"; the engine always puts it first, so it's always a top shadow). `missingPiece` is the bare `getBridgeShadow().missingPiece?.text ?? genericMissingPiece`. `missingPieceSplit` maps the variant `veryWide` → `'very wide'`.

  New Liquid variables:

  | Variable | Value | Contact property? |
  |---|---|---|
  | `lc_attract_clients_title` | title | yes |
  | `lc_quality_word` | quality word | yes |
  | `strongest_circuit` | strongest circuit | yes |
  | `circuits` | circuits joined with ", " | yes |
  | `lc_communication_style` | style | yes |
  | `top_shadows` | top two joined with ", " | yes |
  | `missing_piece` | missing piece | yes |
  | `missing_piece_split` | split kind | yes |
  | `strength_names` | strengths joined with ", " | yes |
  | `definition_type` | definition | yes |
  | `conscious_mercury_gate` | e.g. "62.3" | yes |
  | `circuit_list` | list | no (context only) |
  | `other_circuit_list` | list | no (context only) |
  | `top_shadow_list` | list | no (context only) |
  | `age_group` | age group | no: **time-dependent**, added to `TIME_DEPENDENT_VARS`, computed from `chart.birthTime` and `asOf` |

- [ ] **Step 1: Write the failing tests** in `tests/attract-clients-context.test.ts`:
  - Your test chart's context (`buildLiquidContext(parseChartRecordForEmail(rec))`):
    - `lc_attract_clients_title` === `'Public Tribal Builder, jazz-style storyteller'`
    - `top_shadow_list` equals `['Overcompensating', 'Touchy & nervous']`
    - `missing_piece` === `''`
  - **Review Focus 3:** the Sevilla chart (a wide split): `top_shadow_list[0]` === `'Blaming others for something missing'` and `missing_piece_split` === `'wide'`
  - A triple-split chart (`definition: 3`): no bridge name in `shadows`
  - **Review Focus 2:** a chart whose bridge has no missing piece (`bridges: null`, `definition: 2`) → `missing_piece` === `'that one missing piece'`
  - **Review Focus 5:** a record with no `meta.birthData.time` → `age_group` === `''`
  - `TIME_DEPENDENT_VARS.has('age_group')`; `buildContactPropertyValues` includes `lc_attract_clients_title` and not `age_group`
  - `age_group` follows `asOf`: build the context twice with `asOf` a day apart around a 30th birthday and see it change

- [ ] **Step 2: Run** `pnpm vitest run tests/attract-clients-context.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - In `parseChartForEmail`: add the fields.
  - In `resolve.ts`: add the text variables to `contactProperties`, every variable to `buildLiquidContext`, and `age_group` beside `yearlyCycleValues`. Add `'age_group'` to `TIME_DEPENDENT_VARS`.
  - Check that broadcasts handle the new list conditions the way they already handle `strength_themes` (dynamic sections). If they don't, stop and report.

- [ ] **Step 4: Run** the test, then `pnpm test:run`. Expected: all green, including the sample-chart and newsletter tests.

- [ ] **Step 5: Ready to commit.** Proposed: `feat: Editor variables for the attract-clients lead magnet`

### Task 3: The fields in the editor

**Files:**
- Modify: `lib/newsletter/email-fields.ts`, `lib/newsletter/condition-syntax.ts`, `app/admin/newsletters/[id]/[number]/conditional-node.tsx`
- Test: `tests/attract-clients-fields.test.ts`

**Interfaces:**
- Consumes: Task 1's `CIRCUIT_NAMES` and `AGE_GROUPS`, plus the variables from Task 2.
- Produces:
  - **`EMAIL_FIELDS` entries:**

    | Key | Label | Values |
    |---|---|---|
    | `lc_attract_clients_title` | Attract Clients Title | none |
    | `lc_quality_word` | Quality Word | Trusted / Public / Wise / Expert |
    | `strongest_circuit` | Strongest Circuit | `[...CIRCUIT_NAMES, 'None']` |
    | `circuits` | Circuits | none |
    | `lc_communication_style` | Communication Style | the five styles |
    | `top_shadows` | Top Shadows | none |
    | `missing_piece` | Missing Piece | none |
    | `missing_piece_split` | Something Missing Kind | simple / wide / very wide |
    | `strength_names` | Strengths | none |
    | `definition_type` | Definition Type | `definitions` |
    | `conscious_mercury_gate` | Conscious Mercury Gate | none |
    | `age_group` | Age Group | `AGE_GROUPS` |

  - **`LIST_FIELDS` entries:**

    | Key | Label | Operators |
    |---|---|---|
    | `circuit` | Circuits | `has` → `circuit_list`, `doesn't have` → negated |
    | `other_circuit` | Other Circuits | `has` / `doesn't have` → `other_circuit_list` |
    | `top_shadow_in` | Top Shadows | `has` / `doesn't have` → `top_shadow_list` |

    Key names that collide with an `EMAIL_FIELDS` key are not allowed, because `FIELD_BY_KEY` would merge them.
  - **`LIST_FIELD_VALUES`:** `circuit` and `other_circuit` → `CIRCUIT_NAMES`; `top_shadow_in` → `SHADOW_NAMES`.
  - Text-only fields (`lc_attract_clients_title`, `circuits`, `top_shadows`, `strength_names`, `conscious_mercury_gate`, `missing_piece`) are filtered out of `CONDITION_FIELDS`, like `throat_voices`.

- [ ] **Step 1: Write the failing tests:**
  - for each new list field and value: `parseCondition(composeCondition(field, op, value))` deep-equals `{ type: 'chart', field, op, value }`
  - `composeCondition('strongest_circuit', '==', 'Support')` === `'strongest_circuit == "Support"'` and round-trips
  - no `LIST_FIELDS` key equals an `EMAIL_FIELDS` key

- [ ] **Step 2: Run** `pnpm vitest run tests/attract-clients-fields.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** the entries above.

- [ ] **Step 4: Run** the test, then `pnpm test:run`. Expected: all green.

- [ ] **Step 5: In the dev editor** (`pnpm dev`, `/admin/newsletters/1/<a lead magnet>`), check that the new fields show in the if-then picker and the variable picker. Don't save anything.

- [ ] **Step 6: Ready to commit.** Proposed: `feat: Attract-clients fields in the newsletter editor`

### Task 4: Admin links

**Files:**
- Modify: `lib/newsletter/lead-magnet.ts` (add `export const ATTRACT_CLIENTS_SLUG = 'attract-clients'`), `app/admin/page.tsx`, `app/admin/[id]/page.tsx`
- Test: `tests/admin-attract-clients-link.test.tsx`

**Interfaces:**
- Consumes: `attractClientsTitle(chart)` (Task 1).
- Produces: link href `/${ATTRACT_CLIENTS_SLUG}?s=${id}&preview=true`.

- [ ] **Step 1: Write the failing tests** (render the list the way `tests/admin-preview-ui.test.tsx` does, with made-up subscribers):
  - each subscriber with a chart has a link with that href, `target="_blank"`, `rel="noopener noreferrer"`, and a `title` equal to `attractClientsTitle(chart)`
  - clicking it doesn't call the router push for the detail page
  - a subscriber whose chart makes `attractClientsTitle` throw (mock it) still gets the link with title `'Attract clients page'`, other rows are unaffected, and `console.error` was called
  - the detail page has "View attract clients page →" with the same href

- [ ] **Step 2: Run** `pnpm vitest run tests/admin-attract-clients-link.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - On the list: put a `Magnet` icon (`lucide-react`, `size={16}`, `aria-hidden`) in an `<a>` beside the Eye button, styled like it (`opacity: 0.6`). Add `aria-label={\`Attract clients page for ${first_name}\`}` and `onClick={e => e.stopPropagation()}`. Work out the titles in a `useMemo` keyed on the subscriber list, inside a try/catch that logs with `console.error`.
  - On the detail page: a `Link` styled with `styles.publicLink`, under "View public chart →".

- [ ] **Step 4: Run** the test, then `pnpm test:run`. Expected: all green.

- [ ] **Step 5: Ready to commit.** Proposed: `feat: Admin links to each reader's attract-clients lead magnet`

### Task 5: The lead magnet's text and the SQL file

**Files:**
- Create (scratchpad, not the repo): the generator script `attract-clients-body.ts` and the real-subscriber check script
- Create: `migrations/042_insert_attract_clients_lead_magnet.sql`
- Test: `tests/attract-clients-sql.test.ts`

**Interfaces:**
- Consumes: all variables from Tasks 2–3, `ATTRACT_CLIENTS_SLUG`, and `transformPastedContent(blocks)` from `app/admin/newsletters/[id]/[number]/liquid-paste.ts`.
- Produces: one `INSERT INTO newsletter_issues (number, newsletter_id, subject, slug, description, landing_pitch, body_json, body_html, lead_magnet)` with:
  - `number` and `newsletter_id` worked out as in `createLeadMagnet()`, with `newsletter_id` set to `(SELECT id FROM newsletters ORDER BY id LIMIT 1)`
  - subject `How you’re designed to attract clients`
  - slug `attract-clients`
  - `landing_pitch` `''`
  - `body_json` as a `$body$…$body$::jsonb` literal
  - `body_html` `''`
  - `lead_magnet` true
  - `ON CONFLICT DO NOTHING` is not available (no unique slug), so start with a guard comment and a `WHERE NOT EXISTS (SELECT 1 FROM newsletter_issues WHERE slug = 'attract-clients' OR old_slugs ? 'attract-clients')`

**How the text is built:**
- The generator writes flat TipTap blocks, then runs `transformPastedContent`, which turns `{% if %}` / `{% elsif %}` / `{% else %}` / `{% endif %}` paragraphs into `conditionalBlock` nodes and `{{ var }}` into variable nodes.
- Each if-then is a top-level block wrapping whole paragraphs or its own one-or-more-item `bulletList`. Each bullet is a list item whose paragraph is the title in bold, then a space, then the text.
- Conditions are single-field, in exactly the form `composeCondition()` produces. An "and" is nested if-thens.
- The opening paragraph's sentence halves can't be block if-thens, so that one paragraph holds inline Liquid as plain text: `{% if … %}…{% elsif … %}…{% endif %}`. It renders the same, and the editor shows it as text.

**Mapping the handoff's rules to conditions:**

| Rule | Condition |
|---|---|
| role | `career_type == "Builder (any)"` expands via `ANY_VALUES`; otherwise `career_type == "Initiator"` / `"Advisor"` / `"Evaluator"`, Classic/Express by name |
| quality word | `lc_quality_word == "…"` |
| 2/4, 2/5 natural | `quality_conscious == "2"` and then `lc_quality_word != "Wise"` |
| a 3 except 1/3 | qualities contains "Pioneer" and then `lc_quality_word != "Expert"` |
| 5/1, 5/2, 6/2, 6/3 choosy | `quality_conscious == "5"` then `quality_unconscious` 1 or 2; `quality_conscious == "6"` then 2 or 3 |
| a 6 → age | qualities contains "Leader" and then `age_group == "…"` |
| voice | Definition: has defined "Communication & Action" (rock), else jazz |
| style | `lc_communication_style == "…"` |
| circuits (Builder, Advisor) | `strongest_circuit == X` for each X, then Other Circuits has X for each X in `CIRCUIT_NAMES` order |
| circuit (Initiator) | `strongest_circuit == X` only |
| exchange vs free ends | Circuits has Support → exchange; elsif has Logical Sharing → free ends; elsif has Experiential Sharing → free ends |
| deciding | `career_type == "Evaluator"` → month; else `inner_authority == …`, with Emotional nested by career type |
| shadows | Top Shadows has "Touchy & nervous" (Talking), has "Overcompensating" (Turning); Keeping in `getShadows()` order: `missing_piece != ""` → `nothingMissing` text with `{{ missing_piece }}`, then Role confusion, Unable to let go, Mentally defensive, Losing focus, Too much in a hurry, Over zealous |
| notice | Evaluator → "surprised and delighted"; else `{{ signature_theme_adjective }}`, both with `{{ not_self_theme_adjective }}` |
| closing | Circuits has Self-Empowerment |
| "What this is based on" | `h2` and one paragraph per line, labels as in the handoff's `basis` (Top shadows, not Top hot spots), values from variables (`{{ career_type }}`, `{{ quality_conscious }}/{{ quality_unconscious }}`, `{{ decision_making_strategy }}`, defined/undefined via the Definition condition, `{{ conscious_mercury_trait }} ({{ conscious_mercury_gate }})`, `{{ strength_names }}`, `{{ circuits }}`, `{{ definition_type }}`, `{{ top_shadows }}`); a line whose value can be empty sits in an `!= ""` if-then |

- [ ] **Step 1: Write the failing test** in `tests/attract-clients-sql.test.ts`. It reads the SQL file, extracts the `$body$` JSON and walks it:
  - **Review Focus 4:** every `conditionalBranch` condition that isn't `else` satisfies `parseCondition(c) !== null` and recomposes to the identical string
  - every variable node's `variableId` is a key of `buildLiquidContext(SAMPLE_CHART)` or `first_name`
  - the slug in the file === `ATTRACT_CLIENTS_SLUG`
  - the subject is `How you’re designed to attract clients`
  - the words "hot spot", "chart", "reading" and "profile" appear nowhere in the text nodes

- [ ] **Step 2: Run** `pnpm vitest run tests/attract-clients-sql.test.ts`. Expected: FAIL (file missing).

- [ ] **Step 3: Write the generator** in the scratchpad, run it with `pnpm tsx` to write the SQL file, then run the test. Expected: PASS.

- [ ] **Step 4: Real-subscriber check (scratchpad, read-only).**
  - Load every active subscriber with a chart using `SELECT` only, through `@neondatabase/serverless` and `DATABASE_URL` from `.env.local`.
  - Render the generated blocks as simple HTML through `resolveLiquid` with each reader's context.
  - Compare each reader's bullet titles with the handoff's `getAttractClientsPage()`, copied into the scratchpad with the design doc's split correction.
  - Expected:
    - no throws
    - no duplicate bullet in any reader's page
    - the expected titles in the handoff file all present
    - the only differences: split-shadow cases, and the order of non-strongest circuits
  - Report counts only. Save nothing in the repo.

- [ ] **Step 5: Ready to commit.** Proposed: `feat: SQL to insert the attract-clients lead magnet`

### Task 6: Rename, comment fix and docs

**Files:**
- Modify: the tests that use `get-clients` / "How you're built to get clients" (`tests/lead-magnet-signup.test.ts`, `tests/chart-form-signup.test.tsx`, `tests/chart-link.test.ts`, `tests/lead-magnet-slug.test.ts`, `tests/chart-link-route.test.ts`, `tests/chart-link-email.test.ts`, and any others `grep -rn "get-clients\|get clients"` finds outside `docs/superpowers/`), `CLAUDE.md`, `lib/types/chart.ts`

- [ ] **Step 1:** Replace `get-clients` → `attract-clients` and "How you’re built to get clients" / "Get clients" → "How you’re designed to attract clients" in those tests and `CLAUDE.md`. Leave the dated design and plan docs alone.

- [ ] **Step 2:** In `lib/types/chart.ts`, change the `ChartGate.mode` comment to `0 = design only, 1 = personality only, 2 = both (one person's chart; a connection chart differs)`.

- [ ] **Step 3: Update `CLAUDE.md`.**
  - Under "Editor chart if-thens", add the new fields:
    - the `lc_` naming rule
    - `age_group` as time-dependent
    - "Facilitator" as a title-only word
    - that the rules live in `lib/hd-chart/client-facts.ts`
  - Under *Lead magnets*, add `/attract-clients` (inserted by `migrations/042_…`, words in the editor).

- [ ] **Step 4: Run** `pnpm test:run && npx tsc --noEmit && pnpm build && pnpm lint`. Expected: all pass, no warnings.

- [ ] **Step 5: Report to Shawn.**
  - that it's ready, with the proposed commit message(s)
  - the steps for him: run 041 if not yet, run 042, open the lead magnet in `/admin/newsletters/1`, click **Save** once (this writes `body_html` from the editor), then open his own Magnet link from `/admin`
  - every `NEW COPY` line used
  - the circuit-order difference
  - the real-subscriber check counts
