# Landing Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two landing pages (`/work`, `/design`) sharing one signup form and set of sections, recording UTM attribution, landing page and an Austin opt-in per subscriber, with link-preview images; `/see-your-design` and `/chart` redirect permanently to `/design`.

**Architecture:** Per-page text lives in one content module that the pages and their Open Graph images both read. Attribution is parsed by one pure module used by the form (at submit) and re-applied by `POST /api/subscribers`. New nullable columns on `subscribers`; the insert writes them, the upsert's conflict branch never touches them (first answer wins).

**Tech Stack:** Next.js 16 App Router, React, CSS modules, `next/og` `ImageResponse`, Neon raw SQL, Vitest (+ happy-dom for components).

**Spec:** `docs/superpowers/specs/2026-12-13-landing-pages-design.md`

**Worktree:** `/Users/shawn/Development/github/livecorrectly-site-landing-pages`, branch `landing-pages` (Tasks 1–7). Task 8 is on branch `landing-pages-copy`, created from `landing-pages`.

## Global Constraints

- Copy is the brief's text verbatim (reproduced in Task 4), except the details answer and the weekly-letter day (DB). Never reword; propose instead.
- No "Human Design" above the Questions section on either page. No "reading", "chart" or "profile" in visitor-facing copy on these pages.
- Form fields unchanged except the Austin checkbox; last name stays.
- Design tokens only (`--ground`, `--ink`, `--ink-soft`, `--stone`, `--stone-line`, `--plum`, `--plum-soft`, `--action`, `--action-hover`; `--display`, `--body`). No legacy aliases (`--coral`, `--muted`, …) in new code; no new box colour that reuses `--plum-soft`.
- Don't let a `.wrap`-style `padding` shorthand zero an element's vertical padding (split horizontal/vertical).
- Values with a single source are read from it: production URL from `PRODUCTION_URL` (`lib/site-url.ts`), send day from `getNewsletterPublication(1)` + `weekdayName`, headings from the content module.
- GA4 events fire only after the action succeeds.
- Run `pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, `pnpm lint` before each commit; all green, no warnings.
- The migration is created, not run: Shawn runs it.

## Review Focus

1. Mixed case / padded values (`?src=%20LinkedIn%20`) → stored `linkedin`. Test in Task 1.
2. Present-but-empty `?utm_source=` with `?src=instagram` → `instagram`; both empty → `direct`. Test in Task 1.
3. A client that bypasses the form posts `utm_source: "<script>"` or a 101-char value → API stores `direct`. Test in Task 2.
4. Austin box left unticked → `false` is stored, not null; purchase signups → null. Tests in Tasks 2 and 3.
5. `/see-your-design?src=linkedin` lands on `/design?src=linkedin` (Next keeps the query on redirects with no `destination` query) and `/see-your-design/<id>` is not redirected. Test in Task 5.

---

### Task 1: Attribution parsing

**Files:**
- Create: `lib/attribution.ts`
- Test: `tests/attribution.test.ts`

**Interfaces:**
- Produces:
  - `type LandingPage = 'work' | 'design'`
  - `isLandingPage(v: unknown): v is LandingPage`
  - `cleanUtmValue(v: unknown): string | null` — non-strings → null; trim + lowercase; must match `/^[a-z0-9._-]{1,100}$/` else null.
  - `interface Attribution { utm_source: string; utm_medium: string | null; utm_campaign: string | null }`
  - `attributionFromSearch(search: string): Attribution` — `utm_source` = cleaned `utm_source` ?? cleaned `src` ?? `'direct'`.
  - `interface SignupFields extends Attribution { page: LandingPage; austin_local: boolean }`
  - `signupFieldsFromBody(raw: unknown): SignupFields | null` — null unless `raw` is an object with a valid `page`; re-cleans each UTM value (invalid source → `'direct'`); `austin_local: raw.austin_local === true`.

- [ ] **Step 1: Write failing tests** — `cleanUtmValue(' LinkedIn ') === 'linkedin'`; `cleanUtmValue('a b') === null`; `cleanUtmValue('x'.repeat(101)) === null`; `cleanUtmValue('x'.repeat(100))` kept; `cleanUtmValue(42) === null`; `attributionFromSearch('?src=Instagram')` → `{utm_source:'instagram', utm_medium:null, utm_campaign:null}`; `attributionFromSearch('?utm_source=linkedin&src=instagram').utm_source === 'linkedin'`; `attributionFromSearch('?utm_source=&src=instagram').utm_source === 'instagram'`; `attributionFromSearch('').utm_source === 'direct'`; `attributionFromSearch('?utm_source=ig&utm_medium=social&utm_campaign=spring_2027')` keeps all three; `signupFieldsFromBody(undefined) === null`; `signupFieldsFromBody({page:'home'}) === null`; `signupFieldsFromBody({page:'work', utm_source:'<script>', austin_local:'yes'})` → `{page:'work', utm_source:'direct', utm_medium:null, utm_campaign:null, austin_local:false}`.
- [ ] **Step 2:** `pnpm test:run tests/attribution.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `lib/attribution.ts` with `URLSearchParams`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Commit** `feat: Parse UTM attribution for signups`

### Task 2: Store attribution and Austin opt-in

**Files:**
- Create: `migrations/040_add_subscriber_attribution.sql`
- Modify: `lib/types/subscriber.ts` (`Subscriber`), `lib/db.ts` (`createSubscriber`), `app/api/subscribers/route.ts`
- Test: `tests/subscriber-attribution.test.ts` (mock pattern from `tests/purchase-routes.test.ts`)

**Interfaces:**
- Consumes: `SignupFields`, `signupFieldsFromBody` (Task 1).
- Produces: `Subscriber` gains `utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; page: LandingPage | null; austin_local: boolean | null`. `createSubscriber(data)` gains `signup: SignupFields | null`. `POST /api/subscribers` body accepts optional `signup: { page, utm_source, utm_medium, utm_campaign, austin_local }`.

- [ ] **Step 1: Migration** — `ALTER TABLE subscribers ADD COLUMN utm_source text, ADD COLUMN utm_medium text, ADD COLUMN utm_campaign text, ADD COLUMN page text CHECK (page IN ('work','design')), ADD COLUMN austin_local boolean;` with a header comment: nullable; null = unknown/never asked (rows before this change, purchase signups).
- [ ] **Step 2: Write failing tests** — POST with `signup: {page:'design', utm_source:'linkedin', utm_medium:'social', utm_campaign:null, austin_local:true}` → `createSubscriber` called with `signup` equal to that; POST with `signup: {page:'work', utm_source:'<script>', austin_local:false}` → `signup.utm_source === 'direct'`, `austin_local === false`; POST with no `signup` (purchase body with `guide_purchase`) → `signup: null`.
- [ ] **Step 3:** Run → FAIL.
- [ ] **Step 4: Implement** — route passes `signup: signupFieldsFromBody(body.signup)`. `createSubscriber` inserts the five columns (`${data.signup?.utm_source ?? null}` etc.). The `ON CONFLICT … DO UPDATE SET` list stays exactly as it is (it must not include the new columns) — add a one-line comment saying so (first answer wins).
- [ ] **Step 5:** Run → PASS; full suite green.
- [ ] **Step 6: Commit** `feat: Store signup attribution and Austin opt-in` — then tell Shawn to run migration 040 before deploying.

### Task 3: Form sends attribution, page and Austin opt-in

**Files:**
- Modify: `components/chart-form.tsx`, `components/chart-form.module.css`
- Test: `tests/chart-form-signup.test.tsx` (harness from `tests/chart-form-purchase.test.tsx`)

**Interfaces:**
- Consumes: `LandingPage`, `attributionFromSearch` (Task 1); `signup` body shape (Task 2).
- Produces: `ChartForm` props `{ purchase?: …; page?: LandingPage; id?: string }`. `id` goes on the `<form>` (landing pages use `id="signup"`).

- [ ] **Step 1: Write failing tests** (set `window.history.replaceState({}, '', '/design?src=LinkedIn')` before submit):
  - with `page="design"`: checkbox labelled "I live in or near Austin. Tell me about local events." is present and unchecked; submitting posts `signup: {page:'design', utm_source:'linkedin', utm_medium:null, utm_campaign:null, austin_local:false}`; after ticking it, `austin_local: true`; `track` called with `'generate_lead'` and params including `page: 'design', utm_source: 'linkedin'`.
  - without `page` (purchase): no Austin checkbox; posted body has no `signup` key.
  - with `page="work"` the redirect after save is still `/see-your-design/${SAVED_ID}?from=form`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** — read `attributionFromSearch(window.location.search)` inside `handleBirthSubmit`; Austin checkbox (controlled, same `checkrow`/`checkbox`/`checkLabel` styles as "I'm not sure…") rendered only when `page` is set, placed after Birth place, before the submit button; add `page`/`utm_source` to `generate_lead` params only when `page` is set. Leave the "Reading your design…" text alone (Task 8 changes it).
- [ ] **Step 4:** Run → PASS; full suite green.
- [ ] **Step 5: Commit** `feat: Signup form records where the visitor came from`

### Task 4: Landing pages

**Files:**
- Create: `lib/landing/content.ts`, `components/landing/landing-page.tsx`, `components/landing/landing-page.module.css`, `components/landing/back-to-form.tsx`, `app/(public)/work/page.tsx`, `app/(public)/design/page.tsx`
- Test: `tests/landing-content.test.ts`, `tests/landing-page.test.tsx`

**Interfaces:**
- Consumes: `ChartForm` with `page` and `id` (Task 3); `LandingPage` (Task 1).
- Produces:
  - `interface Quote { text: string; name: string; role: string }`
  - `interface LandingContent { page: LandingPage; heading: string; opening: string; outcomes: [string, string, string]; quote: Quote }`
  - `LANDING: Record<LandingPage, LandingContent>`
  - `howItWorks(sendDay: string | null): string`, `BIO: string`, `FAQS: { q: string; a: string }[]`
  - `landingMetadata(page: LandingPage): Metadata` — title `${heading} — Live Correctly`, description = `opening`, `openGraph`/`twitter` title+description the same (images come from Task 7's file convention).
  - `<LandingPage content={LandingContent} sendDay={string | null} />` (server component).
  - `<BackToForm page={LandingPage} />` (client): link to `#signup` labelled "See how you're designed", fires `track('back_to_form_click', { page })` on click.

Exact copy for `lib/landing/content.ts` (curly apostrophes, as written):

- work — heading: "Find out what you're built for at work". opening: "If work keeps wearing you out, it's usually not a lack of discipline. It's work that doesn't use what you're best at. Enter your birth details and in a couple of minutes you'll see how you're built to work." outcomes: "You'll understand why some work drains you, and stop blaming yourself for it" / "You'll know what kind of work uses what you're best at, so your next step is a choice instead of a guess" / "You'll have a way of making decisions you can trust, based on how you actually decide best". quote: "In the last three months of my time there, I've connected with more people than I ever did in the last 10 years." — Bi, engineering manager.
- design — heading: "Stop forcing yourself into someone else's way". opening: "Most advice is written for someone built differently from you. If it never worked for you, that's not a flaw. Enter your birth details and in a couple of minutes you'll see how you're built." outcomes: "You'll know what gives you energy and what wears you out, and feel less guilty about needing rest" / "You'll have a way of making decisions you can trust, instead of second-guessing yourself" / "You'll understand why some conversations with the people closest to you keep going wrong". quote: "It felt like a permission slip, not only to retreat but to do things in my business my way." — Korynn, Creative Director.
- howItWorks: "You'll see your design straight away. Over the next few days I'll send a few short emails explaining what it means for you, then my weekly letter" + (sendDay ? ` on ${sendDay}s` : '') + ". It's free, there's no card, and you can unsubscribe anytime."
- BIO: "I'm Shawn Lauzon, based in Austin. I spent most of my career as a software developer, on small teams and at bigger companies like IBM, and now I help individuals and teams make the most of what they're best at. I'm a certified Human Design and BG5 consultant, with about ten years of Authentic Relating behind me."
- FAQS: "Do I need my exact birth time?" → "The closer the better, but most of your design doesn't depend on it. Tick \"I'm not sure of my exact time\" if you don't know." / "What is this based on?" → "Human Design, a system that uses your birth date, time and place. You don't need to know anything about it; the emails explain what you need." / "What will you do with my details?" → "I use them to make your design and to send you emails, including offers timed to your design. I don't share or sell them." / "Does it cost anything?" → "No. It's free, with no card."
- Section headings: "What you'll get out of it", "How it works", "Who I am", "Questions".

- [ ] **Step 1: Write failing tests** — content: for each page, `heading`, `opening` and `outcomes` contain none of `/human design|reading|chart|profile/i`; `howItWorks('Wednesday')` contains "weekly letter on Wednesdays."; `howItWorks(null)` contains "weekly letter. It's free". Page render (happy-dom, mock `ChartForm`): headings appear in order opening → "What you'll get out of it" → "How it works" → "Who I am" → quote → "Questions" → back-to-form link; `<h1>` text equals `LANDING.work.heading`; the headshot `/shawn-lauzon-headshot.jpg` is rendered; the text before the "Questions" heading does not match `/human design/i`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** — pages: `export const revalidate = 3600`; read send day as the old `see-your-design/page.tsx` does; `export const metadata = landingMetadata('work')`. Layout: header with the "Live **Correctly**" wordmark linking to `/` (as the old page), opening two columns ≥ 900px (heading + opening left, `ChartForm page id="signup"` right, so submit is visible without scrolling on desktop), stacked below 900px; sections wrapped in `SectionTracker` (`landing_outcomes`, `landing_how`, `landing_about`, `landing_quote`, `landing_faq`); `SiteFooter` at the end. Style from `components/about.module.css`, `testimonial.module.css` and `app/(public)/see-your-design/page.module.css` — reuse, don't invent.
- [ ] **Step 4:** Run → PASS; `pnpm dev`, check `/work` and `/design` at 1280px and 390px wide (submit visible without scrolling at 1280px).
- [ ] **Step 5: Commit** `feat: Add /work and /design landing pages`

### Task 5: Redirects and internal links

**Files:**
- Modify: `next.config.ts`, `app/sitemap.ts`, `app/(public)/free-guide-to-flow/route.ts`, `components/site-nav.tsx:64`, `components/cta-pair.tsx:52`, `app/(public)/work-with-me/page.tsx:77`, `app/(public)/newsletter/NewsletterIndexCta.tsx:31`, `app/(public)/newsletter/[slug]/NewsletterCta.tsx:17`, `app/(public)/newsletter/[slug]/PersonalizationCallout.tsx:26`, `app/(public)/newsletter/[slug]/SampleValueTooltip.tsx:96`, `tests/cta-pair.test.tsx` (expected href)
- Delete: `app/(public)/see-your-design/page.tsx`, `app/(public)/see-your-design/page.module.css` (after Task 4 no longer imports from it; move any style it still needs into `landing-page.module.css`)
- Test: `tests/redirects.test.ts`

**Interfaces:**
- Produces: `next.config.ts` `redirects()` returns `{source:'/chart', destination:'/design', permanent:true}` and `{source:'/see-your-design', destination:'/design', permanent:true}`.

- [ ] **Step 1: Write failing test** — import `next.config.ts` default, `await redirects()`: both rules present and permanent; no rule's `source` matches `/see-your-design/:…`; no rule has a query in `destination` (so Next keeps the incoming query).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** — redirects; sitemap entry → `/design` plus `/work`; every listed href `/see-your-design` → `/design` (leave `/see-your-design/${id}` links alone); `free-guide-to-flow` → `redirect('/design')`; delete the old page.
- [ ] **Step 4:** `grep -rn '"/see-your-design"\|'"'"'/see-your-design'"'"'' app components lib` → no hits. Run tests → PASS. `pnpm build` then `curl -sI 'localhost:3000/see-your-design?src=linkedin'` against `pnpm start` → `308`, `location: /design?src=linkedin`; `/see-your-design/<an existing id>` → 200.
- [ ] **Step 5: Commit** `feat: Redirect old signup addresses to /design`

### Task 6: Admin shows attribution

**Files:**
- Modify: `app/admin/[id]/page.tsx` (header block, after the email subtitle, ~line 145), its CSS module if needed
- Test: none beyond type-check (display only; the API already returns `SELECT *`)

- [ ] **Step 1: Implement** — one line under the email: `Came from: {utm_source ?? '—'}` + ` / {utm_medium}` and ` / {utm_campaign}` when present, `· Page: {page ?? '—'}`, `· Austin: {austin_local === null ? '—' : austin_local ? 'Yes' : 'No'}`.
- [ ] **Step 2:** `npx tsc --noEmit` clean; check `/admin/<id>` in the dev server.
- [ ] **Step 3: Commit** `feat: Show signup source and Austin opt-in in admin`

### Task 7: Link previews

**Files:**
- Create: `lib/og-image.tsx`, `app/(public)/opengraph-image.tsx`, `app/(public)/twitter-image.tsx`, `app/(public)/work/opengraph-image.tsx`, `app/(public)/work/twitter-image.tsx`, `app/(public)/design/opengraph-image.tsx`, `app/(public)/design/twitter-image.tsx`, `assets/fonts/Fraunces-SemiBold.ttf`, `lib/home-heading.ts`
- Modify: `app/layout.tsx` (metadata), `components/hero.tsx` (heading from `lib/home-heading.ts`)
- Test: `tests/og-image.test.ts`

**Interfaces:**
- Consumes: `LANDING` (Task 4).
- Produces: `OG_SIZE = { width: 1200, height: 627 }`; `renderOgImage(heading: string): Promise<ImageResponse>`; `HOME_HEADING = { first: 'You’ve tried it their way.', turn: 'Now do it yours.' }`.

- [ ] **Step 1: Write failing test** — `OG_SIZE` is 1200 × 627; layout `metadata.metadataBase.href === new URL(PRODUCTION_URL).href`; `metadata.twitter.card === 'summary_large_image'`; each image module exports `size` equal to `OG_SIZE`, `contentType === 'image/png'` and an `alt` equal to its page heading (`LANDING.work.heading`, `LANDING.design.heading`, home: `${HOME_HEADING.first} ${HOME_HEADING.turn}`); calling `renderOgImage('x')` returns a `Response` whose `headers.get('content-type')` is `image/png`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** — font: Fraunces SemiBold static TTF from the google/fonts repo (OFL), read with `fs.readFile(path.join(process.cwd(), 'assets/fonts/Fraunces-SemiBold.ttf'))`. Image: `#FAF8F4` background, heading in Fraunces `#12262A` (~72px, left-aligned, max ~900px wide), wordmark "Live " in `#12262A` + italic "Correctly" in `#8C4A6B` bottom-left, a thin `#C9C2B4` rule — hex copied from `app/globals.css`. Each image route file: `export const size = OG_SIZE; export const contentType = 'image/png'; export const alt = …; export default () => renderOgImage(…)`; twitter files re-export the opengraph module. Layout: `metadataBase: new URL(PRODUCTION_URL)`, `twitter.card: 'summary_large_image'` (titles/descriptions unchanged). Hero renders `HOME_HEADING.first` / `.turn` (no visible change).
- [ ] **Step 4:** Run → PASS; `pnpm build`; open `/opengraph-image`, `/work/opengraph-image`, `/design/opengraph-image` in the dev server and check each heading fits; view source of `/work` shows absolute `og:image` with `width=1200 height=627` and `twitter:card=summary_large_image`.
- [ ] **Step 5: Commit** `feat: Add link-preview images for home and landing pages`
- [ ] **Step 6:** Full verification (`pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, `pnpm lint`), then `git push -u origin landing-pages`.

### Task 8: Copy branch

**Branch:** `git switch -c landing-pages-copy` from `landing-pages`.

**Files:**
- Modify: `components/chart-form.tsx` (submitting text), `app/(public)/privacy/page.tsx` ("How we use your data" list)
- Test: `tests/chart-form-signup.test.tsx` (add one assertion)

- [ ] **Step 1: Failing test** — while the save is pending, the submit button reads "Working out your design…".
- [ ] **Step 2:** Run → FAIL. Change `"Reading your design…"` → `"Working out your design…"`. Run → PASS.
- [ ] **Step 3: Privacy page** — replace the "Email communication" item with: **Email communication.** "I send you a short welcome series about your design, then a weekly letter, including offers timed to your design. Every email includes an unsubscribe link. We use Resend as our email provider." Add after it: **Where you came from.** "When you sign up, I note the link that brought you (for example, LinkedIn or Instagram) so I know which places people find me through."
- [ ] **Step 4:** Full verification, commit `feat: Plainer loading text and updated privacy wording`, `git push -u origin landing-pages-copy`.
