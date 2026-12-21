# Lead Magnets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lead magnets — personalized pages written in the newsletter editor, served at their own top-level address, unlocked by an emailed link — plus six permanent editor if-thens (BG5 terms) that the first one ("How you're built to get clients") needs.

**Architecture:** A lead magnet is a `newsletter_issues` row with `lead_magnet = true`, numbered from its own base and filtered out of every issue query, so the series, one-offs, library and sends never see it. A dynamic top-level route `app/(public)/[leadMagnet]/page.tsx` shows the landing view to unknown visitors and the body (rendered by the same web pipeline as issues) to known readers. New chart facts are pure functions over the stored chart, exposed to Liquid through `parseChartForEmail()` → `buildLiquidContext()`.

**Tech Stack:** Next.js App Router, TypeScript strict, Neon Postgres (raw SQL), liquidjs, TipTap editor, React Email + Resend, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-lead-magnets-design.md` — read it first; this plan argues from it.

## Global Constraints

- Work happens on the `lead-magnets` branch (Shawn asked for a branch). Each task commits **on that branch only**, staging its own files by path (`git add -- <paths>`), never `git add -A`/`.` — the working tree holds unrelated uncommitted work (`app/(public)/thank-you/`, `public/soulpreneurs/`, `tests/soulpreneur-speaker.test.tsx`, `lib/offers.ts`, `tests/offers.test.ts`, `CLAUDE.md`, `docs/superpowers/`) that must not be committed or modified. Nothing is merged to `main` or pushed without Shawn's OK. "Checkpoint" steps below mean: commit on the branch with the proposed message.
- Run `pnpm test:run` before any commit; `npx tsc --noEmit`, `pnpm build` then `pnpm lint` must pass before the work is called complete. Fix any warning or error seen, including pre-existing ones.
- Name: **lead magnet** everywhere (admin labels, code identifiers `leadMagnet` / `lead_magnet`). Never "sheet" or "page" for this thing.
- Copy is Shawn's. Every visitor-facing string this plan introduces that the spec doesn't fix is a placeholder with a `// NEW COPY` comment. Name line placeholder is exactly `for <name>` (rendered `for {name}`).
- BG5 terms in the editor (Functions, Strengths, traits, Career Type).
- Design tokens only (`app/globals.css`); no old aliases (`--grape`, `--coral`, …) in new code. Phone-first layout. Beware the `.wrap` padding-shorthand gotcha (CLAUDE.md).
- Read values from their source: `channelStrengths`, `gateToCenter`, `centerIndexToFunction`, `functionToCenterIndex`, `gateTraits` (`lib/hd-chart/constants.ts`). No copied tables, except the new Throat voices table (new data, lives in `constants.ts`).
- The Neon MCP is read-only: write the migration, Shawn runs it.
- GA4: events fire only after the action succeeds; add new events to CLAUDE.md's event list; admin/preview exclusions unchanged.
- No "get your free chart" in visitor copy; it's "see your design".

## Review Focus

1. **Lead-magnet rows leaking into newsletter flows** — a lead magnet must never shift series numbers, appear in the issue list/library/`generateStaticParams`, or be schedulable. Expected: series "New issue" numbering and deletes behave exactly as before one exists. → Task 4 tests the route guards; Task 11 step checks numbering and the library by hand after the migration.
2. **Voice substring matches** — "I know" is a substring of "I know I can try"; a string `contains` would match both. Expected: the condition matches exact voices only. → Task 2 test `throat voice condition matches exact voices only`.
3. **Unknown top-level paths** — `/anything` that isn't a lead magnet must still 404, and a renamed lead magnet's old address must redirect keeping `?s=` and UTMs. → Task 7 tests.
4. **Who counts as known** — malformed or unknown `?s=`, a subscriber with no chart, a remembered browser whose email bounced/complained. Expected: landing view, never a crash, never someone else's lead magnet. → Task 6 tests.
5. **Lead-magnet sign-up when the email can't be sent** (no `RESEND_API_KEY`, send failure) — the sign-up still succeeds and shows "check your inbox"; the failure is logged. Duplicate email in the full form → one-step link to the lead magnet. → Task 9 tests.

---

### Task 1: Chart facts for the new if-thens

**Files:**
- Modify: `lib/hd-chart/constants.ts` (add `THROAT_VOICES`, `THROAT_CENTER_INDEX`, `MOTOR_CENTER_INDEXES` if not already present as named constants)
- Create: `lib/hd-chart/channel-facts.ts`
- Test: `tests/hd-chart-channel-facts.test.ts`

**Interfaces:**
- Produces (all pure, take `Chart` from `lib/types/chart.ts`):
  - `THROAT_VOICES: ReadonlyArray<{ gate: number; voice: string }>` — in book order: 62 I think, 23 I know, 56 I believe, 16 I experiment/identify, 20 I am now, 31 I lead, 8 I can make a contribution, 33 I remember, 35 I experience/feel, 12 I know I can try, 45 I have.
  - `isChannelConscious(chart: Chart, channelIndex: number): boolean` — true when **both** gates of `channelStrengths[channelIndex].gates` have at least one planet with `activation === 1` (black-only or striped).
  - `definedStrengths(chart: Chart): Array<{ name: string; conscious: boolean }>` — one per `chart.channels` entry.
  - `throatConnections(chart: Chart): Array<{ fn: string; conscious: boolean }>` — one per defined channel with exactly one gate on the Throat (`gateToCenter`, Throat = center index 6); `fn` = `centerIndexToFunction[otherCenter]`.
  - `motorsToThroat(chart: Chart): string[]` — motor Functions (Root 0, Sacral 1, Solar Plexus 3, Ego 4 → their `centerIndexToFunction` names) reachable from the Throat through defined channels (BFS over centers joined by `chart.channels`). Order: center index order.
  - `strengthThemes(chart: Chart): string[]` — unique `thematic` of defined channels, in order of first appearance in `['Empowerment','Sharing','Support']`.
  - `consciousMercuryTrait(chart: Chart): string | null` — `gateTraits[g].trait` for the planet with `id === 5 && activation === 1`.
  - `throatVoices(chart: Chart): string[]` — voices (in `THROAT_VOICES` order) for every Throat gate any planet activates.

- [ ] **Step 1: Write the failing tests.** Build charts with a helper in the test file: `chartWith({ channels: number[], personality: number[], design: number[], centers?: number[] }): Chart` (planets from gate lists; `channels` given as **gate pairs** and converted to indexes by looking up `channelStrengths`). Tests:
  - `photo chart: sacral and throat defined, no motor to throat` — channels 7-31, 10-57, 42-53, 30-41 → `motorsToThroat` = `[]`, `throatConnections` = `[{ fn: 'Identity & Direction', … }]`.
  - `motor reaches throat through G` — channels 2-14, 7-31 → `motorsToThroat` = `['Energy Resource']`.
  - `root reaches throat through spleen` — channels 54-32, 57-20 (Root–Spleen, Spleen–Throat) → includes `'Drive & Stamina'`.
  - `conscious needs a black activation on both gates` — 7 black + 31 black → true; 7 striped (black and red) + 31 black → true; 7 black + 31 red-only → false; both red → false.
  - `function joined by a conscious and an unconscious channel reports both` — 7-31 conscious and 13-33 unconscious → two entries for `'Identity & Direction'`, one `conscious: true`, one `false`.
  - `strength themes` — expected themes from `channelStrengths[i].thematic` of the channels used; no channels → `[]`.
  - `mercury uses the personality mercury only` — personality Mercury gate 39, design Mercury 42 → `gateTraits[39].trait`.
  - `throat voices include hanging gates, in book order` — personality gates 33 and 31 only (no channel) → `['I lead', 'I remember']`.
  - `reflector-like chart with no channels` → every list empty, no throw.
- [ ] **Step 2:** `pnpm vitest run tests/hd-chart-channel-facts.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `lib/hd-chart/channel-facts.ts` and the constants.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Checkpoint** (proposed message: `feat: Chart facts for Throat connections, motors, strengths, Mercury and voices`).

### Task 2: New values in the Liquid context and broadcasts

**Files:**
- Modify: `lib/hd-chart/parse-for-email.ts`, `lib/newsletter/resolve.ts` (`buildLiquidContext`, `contactProperties`)
- Test: `tests/newsletter-throat-conditions.test.ts`; update `tests/newsletter-sample-chart.test.ts` if it enumerates fields

**Interfaces:**
- Consumes: Task 1 functions.
- Produces — new `EmailChartData` fields: `strengths`, `consciousStrengths`, `unconsciousStrengths`, `throatConnections`, `consciousThroatConnections`, `unconsciousThroatConnections`, `motorsToThroat`, `strengthThemes`, `throatVoices` (all `string[]`, de-duplicated), `consciousMercuryTrait: string | null`.
- Produces — Liquid variables: `strengths`, `conscious_strengths`, `unconscious_strengths`, `throat_connections`, `conscious_throat_connections`, `unconscious_throat_connections`, `motors_to_throat`, `strength_themes`, `throat_voice_list` (array), `throat_voices` (string, joined `", "`), `conscious_mercury_trait` (string, `''` when null).
- Produces — `contactProperties` entries `conscious_mercury_trait` and `throat_voices` (so `{{ … }}` output works in broadcasts; arrays are used only in conditions, which dynamic sections render server-side).

- [ ] **Step 1: Write the failing tests** using `resolveLiquid` with a chart from Task 1's helper passed through `parseChartForEmail(chart, null)`:
  - `{% if conscious_throat_connections contains "Identity & Direction" %}` → YES when 7-31 is conscious; NO when it is unconscious.
  - `{% if motors_to_throat contains "Energy Resource" %}` → YES for 2-14 + 7-31.
  - `{{ throat_voices }}` → `I lead, I remember`.
  - `throat voice condition matches exact voices only`: chart activating only gate 12 → `{% if throat_voice_list contains "I know" %}` → NO, `"I know I can try"` → YES.
  - `{{ conscious_mercury_trait }}` → the trait name.
  - `buildContactPropertyValues` includes `conscious_mercury_trait` and `throat_voices`.
- [ ] **Step 2:** `pnpm vitest run tests/newsletter-throat-conditions.test.ts` → FAIL.
- [ ] **Step 3:** Add the fields and variables. `SAMPLE_CHART` picks them up automatically (it's parsed from the fixture); confirm with the sample-chart test.
- [ ] **Step 4:** `pnpm test:run` → all PASS.
- [ ] **Step 5: Checkpoint** (`feat: Throat, motor, strength, Mercury and voice values in newsletter Liquid`).

### Task 3: The if-thens in the editor

**Files:**
- Modify: `lib/newsletter/condition-syntax.ts`, `lib/newsletter/email-fields.ts`, `app/admin/newsletters/[id]/[number]/conditional-node.tsx`
- Test: `tests/condition-syntax.test.ts` (extend), `tests/newsletter-list-field-conditions.test.ts`

**Interfaces:**
- Generalize the Definition pattern into one table in `condition-syntax.ts`:
  `export const LIST_FIELDS: Record<string, { label: string; operators: Record<string, { variable: string; negated: boolean }> }>` containing the existing `definition` field unchanged plus:
  - `strength` — "Strength": `has, consciously` → `conscious_strengths`; `has, unconsciously` → `unconscious_strengths`; `has` → `strengths`; `doesn't have` → `strengths` negated.
  - `throat_connection` — "Communication & Action connected to": `connected, consciously` / `connected, unconsciously` / `connected` / `not connected` over the `*throat_connections` variables.
  - `motor_to_throat` — "Motor connected to Throat": `has` / `doesn't have` over `motors_to_throat`.
  - `strength_theme` — "Strength themes": `has` / `doesn't have` over `strength_themes`.
  - `throat_voice` — "Throat voice": `has voice` / `doesn't have voice` over `throat_voice_list`.
  Compose: `variable contains "X"`, negated → `not variable contains "X"`. `parseCondition` checks LIST_FIELDS (variable + negation) **before** the generic `contains` branch. Keep `DEFINITION_FIELD` / `DEFINITION_OPERATORS` exports working (derive them from the table).
- Values: `STRENGTH_NAMES` (from `channelStrengths`), Functions except `'Communication & Action'` and `'Bringing Traits/Strengths'` for `throat_connection`, the four motor Function names, `['Empowerment','Sharing','Support']` derived from `channelStrengths`, voices from `THROAT_VOICES` — export each from `email-fields.ts`.
- `EMAIL_FIELDS` gains `{ key: 'conscious_mercury_trait', label: 'Conscious Mercury Trait', values: <sorted unique gateTraits traits> }` and `{ key: 'throat_voices', label: 'Throat Voices' }` (variable only — exclude `throat_voices` from the conditional node's field list).

- [ ] **Step 1: Write the failing tests:** for every LIST_FIELDS field and operator, `parseCondition(composeCondition(field, op, value))` round-trips to `{ type: 'chart', field, op, value }`; existing Definition tests still pass; a rendered condition per new field gives YES/NO against a chart from Task 1's helper; `STRENGTH_NAMES` has 36 unique names.
- [ ] **Step 2:** run them → FAIL.
- [ ] **Step 3:** Implement; in `conditional-node.tsx` build the new CHART_FIELDS entries from LIST_FIELDS (operators = its keys) so the UI needs no per-field code.
- [ ] **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** (`feat: Editor if-thens for Strengths, Throat connections, motors, themes and voices`).

### Task 4: Lead magnets in the database

**Files:**
- Create: `migrations/041_add_lead_magnets.sql`, `lib/newsletter/lead-magnet.ts`
- Modify: `lib/db.ts`, `lib/newsletter/loader.ts` (`RawNewsletterIssue`), `app/api/admin/newsletters/[number]/one-off/route.ts`, `app/api/admin/newsletters/[number]/move/route.ts`, `app/api/admin/newsletters/schedule/route.ts` (only if they don't already 404 for a filtered-out number)
- Test: `tests/lead-magnet-db-guards.test.ts`

**Interfaces:**
- Migration 041 (with a header comment in the style of 038/040):
  ```sql
  ALTER TABLE newsletter_issues
    ADD COLUMN lead_magnet boolean NOT NULL DEFAULT false,
    ADD COLUMN landing_pitch text NOT NULL DEFAULT '';
  ALTER TABLE subscribers DROP CONSTRAINT subscribers_page_check;
  ALTER TABLE subscribers ADD CONSTRAINT subscribers_page_check
    CHECK (page ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
  ```
- `lib/newsletter/lead-magnet.ts`: `export const LEAD_MAGNET_NUMBER_BASE = 20000;`
- `RawNewsletterIssue` gains `leadMagnet: boolean; landingPitch: string`.
- `lib/db.ts`:
  - Every existing issue query in the `newsletter_issues` section (`getDbNewsletterIssue`, `getDbNewsletterIssues`, `getDbNewsletterIssueNumbers`, `createNewsletterIssue`'s MAX subqueries, `setNewsletterIssueOneOff`, `deleteNewsletterIssue`'s shifts, `swapNewsletterIssues`, `issueWithConditionalOn`) adds `NOT lead_magnet`. **Exceptions** (they must reach lead magnets for the editor): `getDbNewsletterIssueFull`, `updateNewsletterIssue`, and `deleteNewsletterIssue` for the row itself — deleting a lead magnet renumbers nothing.
  - `setNewsletterIssueOneOff` and `swapNewsletterIssues` return `'not_found'` for a lead magnet.
  - `createLeadMagnet(newsletterId: number): Promise<number>` — numbered `GREATEST(MAX(number) among lead magnets, LEAD_MAGNET_NUMBER_BASE) + 1`, subject `'Untitled'`, empty body.
  - `getLeadMagnets(newsletterId: number): Promise<RawNewsletterIssue[]>` — by number.
  - `getLeadMagnetBySlug(slug: string): Promise<RawNewsletterIssue | null>` and `getLeadMagnetByOldSlug(slug: string): Promise<RawNewsletterIssue | null>` — no cache (edits show immediately).
  - `updateNewsletterIssue` accepts `landingPitch?: string`; when the row is a lead magnet and the slug changes, the old slug is appended to `old_slugs` in the same statement.
- [ ] **Step 1: Write the failing tests** (route-level, mocking `lib/db` like `tests/newsletter-issue-crud.test.ts`): POST to the one-off and move routes for a lead-magnet number gets 404 (db returns `'not_found'`); scheduling a number the loader doesn't return gets 404.
- [ ] **Step 2:** run → FAIL where routes don't map `'not_found'` yet.
- [ ] **Step 3:** Implement the migration file and db changes. Map `'not_found'` to 404 where missing.
- [ ] **Step 4:** `pnpm test:run` and `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Ask Shawn to run `migrations/041_add_lead_magnets.sql` (Neon Console SQL Editor or `psql`). Then verify with the Neon MCP (read-only): `select column_name from information_schema.columns where table_name='newsletter_issues' and column_name in ('lead_magnet','landing_pitch')` → 2 rows.
- [ ] **Step 6: Checkpoint** (`feat: Lead magnets stored with newsletter issues, kept out of the series`).

### Task 5: Lead-magnet addresses

**Files:**
- Create: `lib/newsletter/lead-magnet-slug.ts`
- Test: `tests/lead-magnet-slug.test.ts`

**Interfaces:**
- `RESERVED_SLUGS: ReadonlySet<string>` — every top-level path segment the site answers: folders in `app/` and `app/(public)/` (route groups unwrapped, `(home)` excluded), `next.config.ts` redirect/rewrite sources (`chart`, `see-your-design`, `i`), top-level `public/` entries, metadata routes (`robots.txt`, `sitemap.xml`, `icon.png`, `apple-icon.png`, `favicon.ico`, `opengraph-image`, `twitter-image`), plus `r`, `test`, `api`, `admin`, `_next`.
- `leadMagnetSlugError(slug: string, taken: { otherSlugs: string[] }): string | null` — `null` when OK; otherwise a short admin-facing message for: not matching `^[a-z0-9]+(-[a-z0-9]+)*$`, reserved, or in `otherSlugs` (other lead magnets' current and old slugs, and newsletter issue slugs).
- [ ] **Step 1: Write the failing tests:** `reserved list covers every top-level route` — reads `app/`, `app/(public)/` and `public/` with `fs.readdirSync`, and the `source` values from `next.config.ts`, and asserts each first path segment is in `RESERVED_SLUGS` (this is what keeps the list honest); `leadMagnetSlugError` cases: `get-clients` → null; `austin` → reserved message; `Get Clients` → format message; a slug in `otherSlugs` → taken message.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS.
- [ ] **Step 5: Checkpoint** (`feat: Lead-magnet addresses can't clash with the site's pages`).

### Task 6: Who is reading a lead magnet

**Files:**
- Create: `lib/newsletter/lead-magnet-reader.ts`
- Test: `tests/lead-magnet-reader.test.ts`

**Interfaces:**
- `resolveLeadMagnetReader(input: { linkId: string | null; rememberedId: string | null }, getSubscriber: (id: string) => Promise<Subscriber | null>): Promise<LeadMagnetReader | null>`
- `interface LeadMagnetReader { subscriber: Subscriber; chart: EmailChartData; name: string; fromLink: boolean }` — `name` = `first last` or first alone.
- Rules: `linkId` (already validated with `isSubscriberId`) wins over `rememberedId`. Null when: no id, subscriber not found, subscriber has no chart, or the id came from `rememberedId` and `email_status` is `bounced` or `complained`. From a link, those statuses still count as known (the email arrived).
- [ ] **Step 1: Write the failing tests** for each rule, including `link wins over remembered`, `no last name → first name only`, `bounced via cookie → null`, `bounced via link → reader`, `no chart → null`.
- [ ] **Step 2:** FAIL. **Step 3:** implement (parse with `parseChartRecordForEmail`). **Step 4:** PASS.
- [ ] **Step 5: Checkpoint** (`feat: Decide who is reading a lead magnet`).

### Task 7: The lead magnet's page

**Files:**
- Modify: `lib/newsletter/web.ts` (extract and export `renderIssueBodyForWeb(raw: RawNewsletterIssue, reader: WebReader): Promise<string>` from `renderForWeb`, which then calls it)
- Create: `app/(public)/[leadMagnet]/page.tsx`, `app/(public)/[leadMagnet]/page.module.css`, `app/(public)/[leadMagnet]/opengraph-image.tsx`, `app/(public)/[leadMagnet]/twitter-image.tsx`, `components/lead-magnet/lead-magnet-view.tsx`, `components/lead-magnet/lead-magnet-landing.tsx`, `components/lead-magnet/lead-magnet-tracker.tsx`
- Test: `tests/lead-magnet-page.test.tsx`

**Interfaces:**
- Consumes: `getLeadMagnetBySlug`, `getLeadMagnetByOldSlug` (Task 4), `resolveLeadMagnetReader` (Task 6), `getRememberedSubscriberId`, `isSubscriberId`, `carryQuery` (`lib/newsletter/issue-link.ts`), `renderOgImage`.
- Page behaviour:
  - Not a lead magnet → if an old slug, `permanentRedirect('/<current>' + carryQuery(searchParams))`; else `notFound()`.
  - Known reader → `LeadMagnetView`: title (`subject`), `for {name}` (`// NEW COPY`), body HTML from `renderIssueBodyForWeb(raw, { chart, subscriberId, firstName, lastName })` in the newsletter reading layout (reuse the issue page's body CSS classes or copy their rules into the module using `--narrative`), a link to `/see-your-design/<id>` (label placeholder, `// NEW COPY`), "Not you?" (`components/not-you-link.tsx`), `LightboxLinks`, `RememberSubscriber` when `fromLink`. No P.S., share line, library block or example callout.
  - Unknown → `LeadMagnetLanding` (Task 9 fills in the form behaviour; here it renders title, `landingPitch` split into paragraphs on blank lines, `<ChartForm leadMagnet={{ slug, title }} />` and `ChartLinkRequest`).
  - `generateMetadata`: title `<subject> — Live Correctly`, description `description`, canonical `https://www.livecorrectly.com/<slug>`. `export const dynamic = 'force-dynamic'` (reads cookies; edits must show at once).
  - `LeadMagnetTracker` (client) fires `lead_magnet_view` `{ page: slug, source: 'email_link' | 'remembered' }` once on mount for known readers.
- [ ] **Step 1: Write the failing tests** (mock `lib/db` and the cookie reader; render the server component's output like `tests/landing-page.test.tsx` does): unknown slug → `notFound` called; old slug → redirect to `/get-clients?s=<id>&utm_source=livecorrectly` (query kept); known reader → output contains `for Jane Doe` and the body text, not the form; unknown visitor → contains the pitch and the form, not the body; existing newsletter issue pages still render (run `tests/newsletter-web-reader.test.ts`).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** (`feat: Lead magnets at their own address`).

### Task 8: "Email me my link" sends the lead-magnet link

**Files:**
- Modify: `lib/email/chart-link.ts`, `emails/chart-link.tsx`, `app/api/subscribers/chart-link/route.ts`, `components/chart-link-request.tsx`
- Test: extend `tests/chart-link.test.ts`, `tests/chart-link-email.test.ts`

**Interfaces:**
- `requestChartLink({ email, slug, leadMagnetSlug }: { email: string; slug?: string; leadMagnetSlug?: string }): Promise<ChartLinkResult>` — when `leadMagnetSlug` names a lead magnet (`getLeadMagnetBySlug`), the email's first button links to `${appUrl}/${slug}?s=${id}&utm_source=livecorrectly&utm_medium=email&utm_campaign=chart_link`; the chart link stays; otherwise unchanged. Unknown slug → behaves as without it.
- `ChartLink` props gain `leadMagnet?: { title: string; url: string }`; with it, the subject, preview, intro and button text are placeholders marked `// NEW COPY` (e.g. button `Open <title>`).
- Route accepts `leadMagnetSlug` (string, slug-shaped, else ignored). Still always `{ ok: true }`.
- `ChartLinkRequest` props gain `leadMagnetSlug?: string` (sent in the body) and `alwaysOpen?: boolean` (renders the email field and button from the start, no `autoFocus`).
- [ ] **Step 1: Failing tests:** lead-magnet request emails a link to `/get-clients?s=…` with the UTMs above; unknown lead-magnet slug falls back to the plain email; route ignores a malformed slug; component with `alwaysOpen` renders an email input immediately.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: Checkpoint** (`feat: Email-me-my-link opens the lead magnet`).

### Task 9: Signing up on a lead magnet

**Files:**
- Modify: `lib/attribution.ts`, `app/api/subscribers/route.ts`, `components/chart-form.tsx`, `components/lead-magnet/lead-magnet-landing.tsx`
- Test: extend `tests/attribution.test.ts`, `tests/subscriber-attribution.test.ts`, `tests/chart-form-signup.test.tsx`; create `tests/lead-magnet-signup.test.ts`

**Interfaces:**
- `lib/attribution.ts`: `SignupFields.page` becomes `string`; `signupFieldsFromBody` accepts `work`, `design`, or a value matching `^[a-z0-9]+(-[a-z0-9]+)*$`. `isLandingPage` unchanged.
- `POST /api/subscribers`: when `signup.page` isn't a landing page, look it up with `getLeadMagnetBySlug`; not found → drop `signup.page` attribution to null (keep the rest). Found → after the subscriber is saved and the welcome email path runs, `await requestChartLink({ email: subscriber.email, leadMagnetSlug })`; log (`console.error`) a `'failed'` result, never fail the request. Response gains `leadMagnet: true` when it applied.
- `ChartForm` prop `leadMagnet?: { slug: string; title: string }` — implies `page = slug` (Austin checkbox and attribution on). On success it does **not** route and does not remember the browser; it replaces the form with the "check your inbox" panel: the chart page's existing check-inbox wording (find it in `app/(public)/see-your-design/[id]`), adapted to say their link to `<title>` is in it (adapted parts `// NEW COPY`). Fires `lead_magnet_check_inbox` `{ page: slug }` after the save succeeds. `generate_lead` carries `page: slug`. Duplicate email → existing `emailTaken` branch passes `leadMagnetSlug` to `ChartLinkRequest`.
- `LeadMagnetLanding` renders `<ChartLinkRequest location="lead_magnet" leadMagnetSlug={slug} prompt="Already signed up?" alwaysOpen />` below the form.
- [ ] **Step 1: Failing tests:** attribution accepts `get-clients`, rejects `Get Clients`; route with a lead-magnet `page` calls `requestChartLink` with `leadMagnetSlug` and returns `leadMagnet: true`; route with an unknown slug saves `page: null`; **send failure or no `RESEND_API_KEY` still returns 200** and logs; form with `leadMagnet` shows the check-inbox panel and calls neither `router.push` nor sets `document.cookie`; duplicate email shows the one-step link carrying `leadMagnetSlug`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** (`feat: Signing up on a lead magnet emails the link first`).

### Task 10: Lead magnets in the admin

**Files:**
- Create: `app/api/admin/lead-magnets/route.ts`
- Modify: `app/api/admin/newsletters/[number]/route.ts`, `app/api/admin/newsletters/preview/route.ts`, `app/admin/newsletters/[id]/page.tsx`, `app/admin/newsletters/[id]/[number]/page.tsx`
- Test: `tests/lead-magnet-admin.test.ts`

**Interfaces:**
- `GET /api/admin/lead-magnets` → `{ leadMagnets: Array<{ number, title, slug, updatedAt }> }`; `POST` → `createLeadMagnet(1)` → `{ number }`. Admin auth like the newsletters routes.
- `GET /api/admin/newsletters/[number]` adds `leadMagnet`, `landingPitch`. `PUT` accepts `landingPitch`; for a lead magnet, a slug failing `leadMagnetSlugError` (pass other lead magnets' current+old slugs and issue slugs) → 400 `{ error }`; postscripts are ignored for lead magnets.
- Preview route: body flag `leadMagnet: true` → returns the web rendering (`renderIssueBodyForWeb` for the chosen subscriber) instead of the email.
- Publication page: a "Lead magnets" section with "New lead magnet" (POST then open the editor at `/admin/newsletters/1/<number>`) and a list (title, `/slug` link, last edited).
- Editor page, when `leadMagnet`: heading `Lead magnet — <subject>`; hides "Send as", postscripts, test send/schedule controls and the share line; shows a "Landing pitch" textarea saved with the issue; slug field labelled "Address" with the `livecorrectly.com/` prefix; save errors from the 400 shown inline.
- [ ] **Step 1: Failing tests:** list/create routes (auth, shape); PUT with reserved slug → 400 with the message; PUT saves `landingPitch`; preview with `leadMagnet: true` returns web HTML (no email chrome).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** (`feat: Create and edit lead magnets in the admin`).

### Task 11: Docs and end-to-end check

**Files:**
- Modify: `CLAUDE.md` (Pages/structure: lead magnets; Email pipeline: lead magnets section; Stack: events `lead_magnet_view`, `lead_magnet_check_inbox`, `chart_link_request` location `lead_magnet`, `generate_lead` page values)

- [ ] **Step 1:** Update CLAUDE.md.
- [ ] **Step 2:** `pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, `pnpm lint` → all pass, no warnings.
- [ ] **Step 3:** In the dev server (`RESEND_API_KEY` unset), create a lead magnet `get-clients` with a pitch and a body using each new if-then; then check by hand: `/get-clients` shows the landing view; signing up shows "check your inbox" and reloading still shows the landing view; `/get-clients?s=<that id>` shows the body with `for <name>`; then `/get-clients` alone still shows it (remembered); `/newsletter` library and the issue list don't show it; "New issue" still gets the next series number; `/austin`, `/design`, `/newsletter/<slug>` unchanged; `/not-a-thing` 404s; phone width (375px) reads cleanly.
- [ ] **Step 4: Checkpoint** — report ready; propose a commit message; wait for Shawn.
