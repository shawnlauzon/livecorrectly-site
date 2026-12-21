# "How you're designed to attract clients": design

## Why

This is Shawn's first lead magnet, the one he promises at the Austin Soulpreneurs meetup. Each reader gets a title (for example "Public Tribal Builder, jazz-style storyteller") and short bullets about getting clients, all worked out from their own design. The lead magnet system (`docs/superpowers/specs/2026-12-19-lead-magnets-design.md`, already built on the `lead-magnets` branch) serves it. Shawn writes and rewords the bullets in the newsletter editor without a deploy. The **rules** (which title, which circuit, which style, which shadows) live in code and appear in the editor as fields. The **words** live in the lead magnet's body as Liquid if-thens.

The starting point was a handoff prompt with a code-only version. Its rules, its words and its sign-up text are saved in **`2026-12-20-attract-clients-handoff.md`** (next to this doc); "the handoff" below means that file. Its rules are kept, except where noted under *Corrections*. Its words become the Liquid body. Its separate `/attract-clients/[id]` route is dropped.

## Goals

1. **New permanent editor fields** (conditions and `{{ variables }}`), computed from the stored chart. They are available to every issue and lead magnet, like the earlier editor additions.
2. **The lead magnet itself** at `/attract-clients`, served by the existing lead-magnet page to known readers (`?s=<id>` or a remembered browser). Its landing view (for unknown visitors) is not part of this work.
3. **A SQL file Shawn runs by hand** (Neon is read-only to Claude). It inserts the lead magnet row: slug, title, landing pitch and the full Liquid body holding the handoff's words.
4. **Admin links**: on `/admin`, each subscriber with a chart gets a Magnet link to their lead magnet, with their title as the tooltip; `/admin/[id]` gets a matching text link.
5. **Rename** the `get-clients` example everywhere (tests, docs, CLAUDE.md) to `attract-clients`, and "How you're built to get clients" to "How you're designed to attract clients".
6. Fix the wrong `mode` comment in `lib/types/chart.ts` (0 = design only, 1 = personality only, 2 = both). Nothing reads gate `mode`. The comment says it describes one person's chart (`tests/fixtures/connection-chart.json` doesn't follow it).

## Non-goals (for now)

- **Source marks** (the tap-to-see "where this comes from" buttons). They come in a second step, added automatically from the if-then each piece of text sits in. This step must not make that harder: keep each bullet's if-then around the bullet it decides, and use the new fields' plain names.
- The handoff's `attract_clients_view` / `attract_clients_source_open` events. `lead_magnet_view` already covers the view, and the source event comes with the marks.
- Including a lead magnet in a newsletter issue (unchanged non-goal).

## Anti-goals

- A second rendering path or route for this lead magnet. It renders only through `app/(public)/[leadMagnet]/page.tsx` → `renderIssueBodyForWeb()`.
- Words in code. Every visitor-facing sentence is in the lead magnet's body or landing pitch (editable), except the shared page copy that already exists.
- Copied tables. The rules read `channelStrengths`, `gateToCenter`, `gateTraits`, `shadowNames` etc. from `lib/hd-chart/constants.ts`.
- Rewriting the engine. Hot spots and the missing piece come from `hdChart()` (`getShadows()`, `getBridgeShadow()`, `getTopBridge()`), unchanged.

## Approaches considered

- **A. Code-only page** (the handoff's version, `/attract-clients/[id]` with words in `content.ts`). Rejected by Shawn: it bypasses the lead magnet system and he can't reword it in the editor.
- **B. Rules in code as editor fields, words in the editor (chosen).** The fields are reusable in newsletters, and the words stay Shawn's.
- **C. Everything in Liquid**, including circuit ranking and tie-breaks. Rejected: the tie-breaks can't be expressed in the editor's single-field conditions.

## Corrections to the handoff's rules

- **Split shadows follow the engine.** The handoff counted "something missing" only for a simple split (`splitType() === '2'`). Instead, whenever `getShadows()` lists "Bringing Traits/Strengths", it counts as a shadow (simple, wide, very wide and quadruple splits), with the engine's variant (`getBridgeShadow().variant`: `simple` / `wide` / `veryWide`) and missing piece (`getBridgeShadow().missingPiece`). Its name is the variant's name (`bridgeShadowVariants[variant].name`). A triple split never has it (engine behavior).
- "Facilitator" is a title word only. Career Type is still "Evaluator" everywhere else.

## New editor fields

The rules come from the handoff's `index.ts` and its "plain words" section, and are computed in a new `lib/hd-chart/client-facts.ts` (next to `channel-facts.ts`). They flow through `parseChartForEmail()` → `buildLiquidContext()` with entries in `EMAIL_FIELDS` and, for lists, `LIST_FIELDS`. As with the earlier additions, they reach Resend for broadcasts the same way existing chart fields do, and `sample-chart.ts` includes them.

**Naming (Shawn):** a variable for a term Shawn made up (not a BG5 or Human Design term) starts with `lc_`. Terms from BG5/HD (circuits, shadows, missing piece, age) don't.

| Field (editor label) | Variable(s) | Values |
|---|---|---|
| Attract Clients Title | `lc_attract_clients_title` | e.g. "Public Tribal Builder, jazz-style storyteller" (text only, no condition) |
| Quality Word | `lc_quality_word` | Trusted / Public / Wise / Expert (4 beats 5 beats 6; else Expert) |
| Strongest Circuit | `strongest_circuit` | Logical / Experiential / Empowerment / Support / Self-Empowerment / None. Self-Empowerment only when it's the person's only circuit; None for Evaluators |
| Circuits | `circuits` (list: has / doesn't have) | Logical, Experiential, Empowerment, Support, Self-Empowerment |
| Other Circuits | `other_circuits` (list: has / doesn't have) | the person's circuits except the strongest and Self-Empowerment |
| Communication Style | `lc_communication_style` | explainer / storyteller / supporter / cheerleader / rebel |
| Top Shadows | `top_shadows` (list: has / doesn't have) | the first two of the existing `shadows` list (same names and order, split variants named by the engine). Shawn: "shadows", not "hot spots"; BG5 term, so no `lc_`. Picking two in hand-written Liquid was rejected: the editor can't read `shadows[0] == … or …` |
| Something Missing Kind | `missing_piece_split` | simple / wide / very wide (only when the person has "Bringing Traits/Strengths") |
| Missing Piece | `missing_piece` | the bare text of `getBridgeShadow().missingPiece` (e.g. "patience", or a strength name like "talent"), no lead-in words; the body supplies them per split kind. When the engine gives none, the engine's own fallback "that one missing piece" (export `genericMissingPiece` from `constants.ts` rather than copying it) |
| Age Group | `age_group` | under 30 / 30 to 49 / 50 and over. **Time-dependent**: added to `TIME_DEPENDENT_VARS` and worked out as of the send time like `yearly_cycle`; never a shared contact property |

Only `age_group` is time-dependent; the title and every other field don't use age, so they sync like existing chart fields.

**Names as planned** (plan, Task 2–3): circuit values are the BG5 names "Logical Sharing", "Experiential Sharing", "Empowerment", "Support", "Self-Empowerment" (as in "What this is based on"); each list has a text twin, following `throat_voices` / `throat_voice_list`: `circuits` / `circuit_list`, `other_circuit_list`, `top_shadows` / `top_shadow_list`. `missing_piece` and `missing_piece_split` are filled exactly when the person has "Something missing" (the engine always lists it first, so it is always a top shadow), and empty otherwise; `missing_piece != ""` is its condition. Extra text variables for "What this is based on": `strength_names`, `definition_type`, `conscious_mercury_gate`.

Rock/jazz needs no new field: it's the existing Definition condition on Communication & Action (defined vs undefined or open).

Circuit ranking (share of possible channels, then the four tie-breaks) and the circuit table (Logical 7, Experiential 7, Empowerment 11, Support 7, Self-Empowerment 34-57 / 10-57 / 10-20 / 20-34) are as in the handoff. In the body, Builders and Advisors get the strongest circuit's bullet first (`strongest_circuit`), then the others in a fixed order (`other_circuits` contains …). The handoff ordered the others by share; the fixed order is the builder's call, because the editor's conditions are single-field.

## The lead magnet row (SQL file)

- `migrations/042_insert_attract_clients_lead_magnet.sql`, to be run after 041. It inserts one `newsletter_issues` row: `lead_magnet = true`, `newsletter_id` of the existing publication, number from `LEAD_MAGNET_NUMBER_BASE` (the first free one), slug `attract-clients`, subject "How you're designed to attract clients", `landing_pitch` left empty (the landing view is out of scope for now), and the body.
- The body is in **exactly the format the editor saves**: the same HTML and conditional-node markup, the same `liquid_section_map` if the editor fills one. Check this by saving a lead magnet in the dev editor and comparing, so the editor opens the inserted row cleanly and round-trips it unchanged.
- The body holds the handoff's sections (opening paragraph, Finding people, Talking with them, Turning them into clients, Keeping it going, closing line), each bullet inside the if-then(s) the handoff's rules give it. Nested single-field if-thens stand in for "and". "What this is based on" (Shawn confirmed) is written at the end of the body with fields, so Shawn can edit it too: the handoff's `basis` labels and order (Career type, Quality, Decision-making strategy, Communication & Action, Communication trait, Strengths, Circuits, Definition, Top shadows). Each value is an existing field where one exists (`{{ career_type }}`, `{{ decision_making_strategy }}`, `{{ conscious_mercury_trait }}`, the Definition condition for defined/undefined, …). Where none exists, add a text variable alongside the new fields (for example the top shadows joined with ", ", the circuits joined with ", ", the person's strengths joined, and their definition): builder's call on names, reading the existing values from the engine and constants, never copying them. The `NEW COPY` lines from the handoff are listed for Shawn in the handoff report.
- Verified, outside the repo, by a local script: it renders the body for every active subscriber with a chart (read-only) and compares each reader's bullets with the handoff's `getAttractClientsPage()` (copied from the handoff into the scratch script, never into the repo). The words must match, except where the *Corrections* change them and the circuit order differs. The check also confirms nothing throws and nobody gets the same bullet twice. The results stay off the repo. In the repo, unit tests cover `client-facts.ts` against the handoff's plain-words rules and expected titles (fixtures and made-up charts only).

## Admin

- `/admin` list: a `Magnet` icon (lucide-react, same size and opacity as the eye) beside "View chart" on every row with a chart. It links to `/attract-clients?s=<id>&preview=true` in a new tab (`rel="noopener noreferrer"`) and calls `stopPropagation()`. Its `title` is the reader's `lc_attract_clients_title` and its `aria-label` names whose it is. Titles are computed in a `useMemo` over the list. A chart that throws is logged with `console.error`, and the link stays with the tooltip "Attract clients page".
- `/admin/[id]`: "View attract clients page →" under "View public chart →", same address.
- The slug isn't hard-coded in two places: the links read it from one exported constant (with the SQL file using the same value).
- The links always show, even before Shawn runs the SQL file (they 404 until then). No lookup on `/admin`. (Builder's call.)

## Sign-up copy

Out of scope for now (Shawn: "We are not creating the landing page now. Just create the lead magnet."). No landing pitch, no "check your inbox" change, no link-email change. The handoff's sign-up text stays in the handoff file for later.

## Docs

CLAUDE.md: the new fields under "Editor chart if-thens"; under *Lead magnets*, `/attract-clients` as the example; "Facilitator" is only a title word.

## Decided after review

- **"Nothing is missing." is the same for simple, wide and very wide splits** (and quadruple), as in newsletter issue 9, which gives all three variants one block of text. Only `{{ missing_piece }}` differs, as the engine picks it per variant. `missing_piece_split` stays available as a field for later wording.

## Left to the builder

Module and function names; how the new list fields get their Resend representation (follow the earlier additions); the fixed order of the non-strongest circuits; the exact Liquid layout of the body within the editor's format.

- **Shadows, not hot spots** (Shawn). Every visitor-facing "hot spot" in the handoff (the "Top hot spots" line, and later the source marks' "Hot spot:" label) says "shadow" instead. The handoff's `HOT_SPOT_BULLETS` are the top-shadow bullets, tested with `top_shadows contains "<shadow name>"`.

## Changed after the build (December 20, 2026)

Shawn creates the lead magnet from the admin UI ("New lead magnet", Address `attract-clients`) instead of a SQL file, so `migrations/042_insert_attract_clients_lead_magnet.sql` and its test were removed. Everything else above stands.

**Changed on December 20, 2026 (Shawn):** the page's conditions use the
profile's qualities (BG5 names, either side) instead of the quality word:
Influencer (4), then Messenger (5), then Leader (6), then otherwise, in that
order, so every reader gets the same sentences as before. "Use what you've
mastered" goes to every Advisor (no longer skipped for 1/3), and "Try things
before they're perfect" goes to everyone with a 3 (Qualities contains Pioneer,
1/3 included). The quality word itself still makes the title.
