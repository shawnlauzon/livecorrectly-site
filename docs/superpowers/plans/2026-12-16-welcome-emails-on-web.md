# Welcome Emails on the Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every subscriber permanent, personalized web pages for their three welcome emails at `/newsletter/welcome/<1-3>`, listed under "Start here" in the newsletter library.

**Architecture:** The welcome templates (`emails/welcome1-3.tsx`) and `EmailLayout` gain a `web` prop. In web mode the layout drops the email chrome and the templates swap email-only lines for approved web wording. A new App Router page renders the template element directly inside the site's reader shell; visitors without a chart get a description and the free-chart prompt instead.

**Tech Stack:** Next.js App Router (server components), React Email (`react-email`), Vitest, GA4 via `track()`.

**Spec:** `docs/superpowers/specs/2026-12-16-welcome-emails-on-web-design.md`

## Global Constraints

- Email wording lives only in `emails/welcome1-3.tsx`; web variants sit next to the email line they replace (`web ? … : …`). No copied text elsewhere.
- Copy is authoritative: use the approved web wording and descriptions **verbatim** from the spec's "Proposed wording" section. Any other wording change must be proposed to Shawn, not applied.
- Email output must be byte-for-byte unchanged when `web` is unset (existing `tests/welcome-email-branding.test.tsx` stays green; add a snapshot-equality guard).
- No sample-chart rendering of welcome emails. No accounts, no new storage.
- Internal links carry no UTMs (GA4 rule). Email links keep theirs.
- Never hard-code a value with a single source elsewhere: titles come from `getWelcomeSubject()` (`lib/email/subjects.ts`); the contact address comes from the new `CONTACT_EMAIL` constant.
- Design tokens only (`app/globals.css`); reuse the issue page's CSS module patterns.
- **No commits** until Shawn says so (project CLAUDE.md). Each task ends at a checkpoint: run `pnpm test:run`, report, propose a commit message. The working tree already has unrelated changes (`lib/offers.ts`, `tests/offers.test.ts`, `app/(public)/thank-you/`, `public/soulpreneurs/`, `tests/soulpreneur-speaker.test.tsx`) — never stage those with this work.
- Done means: `pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, then `pnpm lint` all pass with no warnings.

## Review Focus

1. **Email regression** — a template rendered without `web` must produce exactly the HTML it does today; a slip in a `web ?` branch would silently change live emails. → Task 2 snapshot-equality test.
2. **Subscriber with no chart / unknown id** — `?s=` that matches nobody, or a subscriber whose `chart` is null, must get the locked view, not a crash. → Task 3 `resolveWelcomeReader` tests.
3. **Out-of-range step** — `/newsletter/welcome/0`, `/4`, `/abc` must 404. → Task 3 `parseWelcomeStep` tests.
4. **Newsletter links to welcome pages lose personalization** — `NEWSLETTER_PATH_RE` matches one path segment only, so `/newsletter/welcome/2` in an issue would go out without `?s=`/UTMs. → Task 4 tests.
5. **Unsubscribed reader** — must still see their emails, plus the resubscribe prompt. → Task 3 test (state carries `unsubscribed: true`) and Task 5 manual check.

---

### Task 1: Contact address constant

**Files:**
- Modify: `lib/site-url.ts`
- Modify: `components/site-footer.tsx`, `app/(public)/privacy/page.tsx`, `components/starter-offer.tsx`
- Test: `tests/site-url.test.ts` (create if absent)

**Interfaces:**
- Produces: `export const CONTACT_EMAIL = 'shawn@livecorrectly.com'` in `lib/site-url.ts`.

- [ ] **Step 1: Failing test** — `it('exports the contact address')`: `expect(CONTACT_EMAIL).toBe('shawn@livecorrectly.com')`.
- [ ] **Step 2:** `pnpm test:run tests/site-url.test.ts` → FAIL (not exported).
- [ ] **Step 3:** Add the constant; replace the four hard-coded `mailto:shawn@livecorrectly.com` occurrences (and the visible address text in those spots, if it's the same literal) with `CONTACT_EMAIL`.
- [ ] **Step 4:** `pnpm test:run` → all PASS. `grep -rn "shawn@livecorrectly.com" app components lib emails` → only `lib/site-url.ts`.
- [ ] **Step 5: Checkpoint** — propose `refactor: Single source for the contact address`.

---

### Task 2: Web mode for EmailLayout and the three templates

**Files:**
- Modify: `emails/components/email-layout.tsx`, `emails/welcome1.tsx`, `emails/welcome2.tsx`, `emails/welcome3.tsx`
- Test: `tests/welcome-web-mode.test.tsx` (new)

**Interfaces:**
- Consumes: `CONTACT_EMAIL` (Task 1).
- Produces:
  - `EmailLayout` prop `web?: boolean`. When true: no `Html`/`Head`/`Preview`/`Body`/`Container`, no `Hr` + address/unsubscribe footer; renders `<Tailwind><div>{children}<Signature/>{postscripts}</div></Tailwind>`. `unsubscribeUrl` becomes optional (required in practice when `web` is false — keep the email call sites passing it).
  - `Welcome1Props.web?: boolean`; in web mode `chartUrl` is used as given (no UTM suffix).
  - `Welcome2Props.web?: boolean`, `Welcome3Props.web?: boolean`.
  - `unsubscribeUrl` optional on all three props types.

- [ ] **Step 1: Failing tests** in `tests/welcome-web-mode.test.tsx`, rendering with `render()` from `react-email` and each template's `PreviewProps`:
  - `email output unchanged`: for each template, `render(<WelcomeN {...PreviewProps}/>)` equals `render(<WelcomeN {...PreviewProps} web={false}/>)`.
  - `web mode drops the email chrome`: for each template with `web` → output has no `Unsubscribe`, no `Indio Drive`, no `<html`, still contains `headshot`.
  - Welcome 1 web: contains `Over these three emails you&#x27;ll begin to recognize` (match React's escaping as rendered), `The next one` inside an `<a` with `href="/newsletter/welcome/2"`, `Last thing, and I read every email:`, `Email me` inside `href="mailto:shawn@livecorrectly.com"`, `because I&#x27;m always improving`; does **not** contain `Tomorrow we start`, `every reply`, `utm_`.
  - Welcome 2 web: contains `Email me and let me know.` and `Email me and ask about it, and I&#x27;ll send you the link.`; not `Hit reply`, not `Reply to this email`.
  - Welcome 3 web: contains `The last one was a lot of information. This one is something you can use immediately`; contains `Look back at yesterday.`; not `Short one today.`, not `Yesterday was a lot of information`, not `Hit reply`; with `guideUrl="/guide/buy?s=x"` the link href is exactly that.
- [ ] **Step 2:** `pnpm test:run tests/welcome-web-mode.test.tsx` → FAIL (web text absent).
- [ ] **Step 3:** Implement `web` in `EmailLayout`, then each template: thread `web` to `EmailLayout`; add `web ? … : …` at exactly the lines in the spec's wording table. Mailto links use `react-email`'s `Link` with the same style the Welcome 3 guide link uses (`EMAIL_COLORS.action`, underline). Welcome 1's "The next one" links to `/newsletter/welcome/2`; for the chart button, `href={web ? chartUrl : chartUrlWithUtm}`.
- [ ] **Step 4:** `pnpm test:run` → all PASS (including `tests/welcome-email-branding.test.tsx`).
- [ ] **Step 5: Checkpoint** — propose `feat: Web mode for the welcome email templates`.

---

### Task 3: Welcome-on-web data: list, step parsing, reader resolution

**Files:**
- Create: `lib/email/welcome-web.ts`
- Test: `tests/welcome-web.test.ts` (new)

**Interfaces:**
- Consumes: `getWelcomeSubject(step)` (`lib/email/subjects.ts`), `WELCOME_SERIES_LENGTH` (`lib/email/welcome.ts`), `getSubscriberById` (`lib/db.ts`), `parseChartRecordForEmail` (`lib/hd-chart/parse-for-email.ts`), `isSubscriberId` (`lib/subscriber-cookie.ts`).
- Produces:
  - `WELCOME_WEB_COPY = { heading: 'Start here' }`.
  - `interface WelcomeWebEntry { step: number; title: string; description: string; path: string }` and `getWelcomeWebEntries(): WelcomeWebEntry[]` — steps 1..`WELCOME_SERIES_LENGTH`, `title` from `getWelcomeSubject`, `path` = `welcomeWebPath(step)`, descriptions verbatim from the spec.
  - `welcomeWebPath(step: number): string` → `/newsletter/welcome/${step}`.
  - `parseWelcomeStep(raw: string): number | null` — integer 1..`WELCOME_SERIES_LENGTH`, else null.
  - `type WelcomeReader = { kind: 'locked' } | { kind: 'personal'; subscriber: Subscriber; chart: EmailChartData; unsubscribed: boolean }` and `resolveWelcomeReader(id: string | null): Promise<WelcomeReader>` — `locked` when id is null, no subscriber matches, or `subscriber.chart` is null.

- [ ] **Step 1: Failing tests** (mock `@/lib/db` as other tests do):
  - `getWelcomeWebEntries()` has 3 entries; entry 2 = `{ step: 2, title: 'The advice that was never for you', description: 'Why good advice so often fails you, and the decision-making strategy that works for your design.', path: '/newsletter/welcome/2' }`; entries 1 and 3 carry the spec's descriptions.
  - `parseWelcomeStep`: `'1'`→1, `'3'`→3, `'0'`/`'4'`/`'abc'`/`'2.5'`/`'02'`→null.
  - `resolveWelcomeReader(null)` → locked; unknown id → locked; subscriber with `chart: null` → locked; subscriber with chart → personal, `unsubscribed` false; `email_status: 'unsubscribed'` → personal with `unsubscribed: true`.
- [ ] **Step 2:** run → FAIL (module missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** — propose `feat: Welcome emails' web list and reader resolution`.

---

### Task 4: Newsletter links to welcome pages stay personalized in email

**Files:**
- Modify: `lib/newsletter/issue-link.ts`
- Test: `tests/newsletter-issue-link.test.ts` (extend)

**Interfaces:**
- Consumes: `welcomeWebPath` (Task 3).
- Produces: `replaceIssueLinks(..., 'email')` also upgrades `https://www.livecorrectly.com/newsletter/welcome/<n>` (optional trailing slash / anchor, no query) to `${APP_URL}/newsletter/welcome/<n>?s=<id>&utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_<number>` (without `s=` when no subscriber). Add `welcomeEmailUrl(step, subscriberId, newsletterNumber)` beside `issueUrl()`, same shape.

- [ ] **Step 1: Failing tests:** welcome link with subscriber → exact URL above; without subscriber → UTMs only; link that already has a query → untouched; `mode: 'web'` → untouched; existing issue-link tests unchanged.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Extend the matcher: check a `^/newsletter/welcome/(\d+)\/?(#.*)?$` pattern before `NEWSLETTER_PATH_RE` (otherwise `welcome` is not matched at all because the existing pattern takes one segment).
- [ ] **Step 4:** `pnpm test:run` → PASS.
- [ ] **Step 5: Checkpoint** — propose `feat: Personalize newsletter links to welcome pages`.

---

### Task 5: The welcome page and the library "Start here" section

**Files:**
- Create: `app/(public)/newsletter/welcome/[step]/page.tsx`, `app/(public)/newsletter/welcome/[step]/WelcomeTracker.tsx`, `app/(public)/newsletter/welcome/[step]/WelcomeLockedCta.tsx`, `app/(public)/newsletter/welcome/[step]/page.module.css`
- Modify: `app/(public)/newsletter/page.tsx`, `app/(public)/newsletter/page.module.css`
- Modify: `CLAUDE.md` (Email pipeline: one bullet on welcome emails on the web; Analytics: add `welcome_view`)

**Interfaces:**
- Consumes: Tasks 2–3; `getWelcomeEmail` is **not** used (it builds email props) — the page creates the element itself: `Welcome1 { firstName, chart, web: true, chartUrl: '/see-your-design/<id>' }`, `Welcome2 { firstName, chart, web: true }`, `Welcome3 { firstName, chart, web: true, guideUrl: guideBuyPath(id) }`.
- Produces: route `/newsletter/welcome/[step]`; GA4 `welcome_view { step, personalized }`; `cta_click { location: 'welcome_locked' }`.

- [ ] **Step 1: Page.** `params.step` → `parseWelcomeStep` → `notFound()` on null. Subscriber id: `?s=` if `isSubscriberId`, else `getRememberedSubscriberId()`; `resolveWelcomeReader(id)`. Metadata: title `${getWelcomeSubject(step)} — Live Correctly`, `robots: { index: false }`. Shell mirrors the issue page: `SiteNav variant="back"` to `/newsletter` (with `?s=` only when it came from the URL), `h1` = title.
  - **personal:** `RememberSubscriber` (only when `?s=` came from the URL, as on issue pages), "Built for <first last>", the template element, `WelcomeTracker step personalized`, and `ResubscribePrompt` (`subscriberId`, `location="welcome_<step>"`, `sendDay` from `getNewsletterPublication(1)` + `weekdayName()` exactly as the library page does) when `unsubscribed`.
  - **locked:** the entry's description, then `WelcomeLockedCta` — `/design` link "Get your free chart" firing `cta_click { location: 'welcome_locked' }` and `ChartLinkRequest location="welcome_locked" prompt="Already have one?"`, styled like the library's `.callout`; `WelcomeTracker personalized={false}`.
- [ ] **Step 2: Library.** Above the issue list: `<section>` with `h2` = `WELCOME_WEB_COPY.heading` and a list of `getWelcomeWebEntries()` — title + description, linking to `entry.path` (plus `?s=<linkParam>` under the existing `linkParam` rule). Style with existing `.item`/`.title`/`.description` classes; no thumbnails.
- [ ] **Step 3:** `npx tsc --noEmit`, `pnpm test:run`, `pnpm build`, `pnpm lint` → all pass, no warnings. If `<Tailwind>` from `react-email` fails in a server component, stop and report — don't work around it.
- [ ] **Step 4: Run it** (`pnpm dev`, browser): `/newsletter` shows "Start here" with three items; `/newsletter/welcome/2?s=<a real subscriber id>` shows that person's strategy, signature, P.S. "Email me…", no footer/unsubscribe; same URL without `?s=` in a fresh session → locked view; `/newsletter/welcome/4` → 404; an unsubscribed subscriber's id → emails plus resubscribe prompt. Check the GA4 events fire in the console/network.
- [ ] **Step 5:** Update CLAUDE.md as listed above.
- [ ] **Step 6: Checkpoint** — propose `feat: Welcome emails on the web, listed under Start here`.
