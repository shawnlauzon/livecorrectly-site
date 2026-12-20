# CLAUDE.md — Live Correctly

## What this is
Live Correctly is a **Human Design practice for solopreneurs** — the individual-facing sibling of Work Correctly (which is for teams). This repo is the marketing site + a lead-magnet flow (free chart) + a personalized email pipeline.

Legal entity: Lauzon Consulting LLC. Brand/DBA: Live Correctly. Contact: shawn@livecorrectly.com · Austin, TX.

## ⚠️ Guardrails — read first
This is a **deliberate rebuild that is simpler than the old app**. The old app was over-engineered; we are not recreating it. Do **not** introduce, and actively push back if asked to add:
- Storage of other people's charts, or the ability to browse them.
- Saved/shareable charts or any persistence beyond the single subscriber row.
- Queues, workers, or job systems. Throughput is very low; keep it boring.

Other hard rules:
- **Shawn's written copy is authoritative.** Never silently change wording. Typo fixes are fine; any substantive wording change must be *proposed*, not applied.
- **Reuse the existing chart engine.** Do not rewrite the Human Design calculation. Call the engine already in the repo.
- **Match the existing design** (tokens below + the reference HTML). Do not fall back to generic shadcn/template defaults.
- **Never hard-code a value that has a single source of truth elsewhere.** Read it from the source (config file, constant, database) instead of duplicating it. If a value appears in `vercel.json`, a shared constant, or a config file, reference that source — don't copy the value.

## Neon MCP
When querying the Neon MCP, use these IDs directly — do not call `list_projects`:
- **Project ID**: `polished-math-44499803`
- **Org ID**: `org-bitter-haze-78473064`
- **Database**: `neondb`

The Neon MCP is configured **read-only**. You cannot run migrations or any DDL/DML yourself. Create the migration file, then ask Shawn to run it (via Neon Console SQL Editor or `psql`).

## Development
**Always run `pnpm lint` after `pnpm build`** — both must pass before considering a change complete.

Tests use Vitest (`pnpm test:run`; tests live in `tests/`). TypeScript strict mode is on; type-check with `npx tsc --noEmit`.

Environment variables — copy `.env.example` to `.env.local` and fill in:
- `DATABASE_URL` — Neon Postgres connection string (required)
- `ADMIN_PASSWORD` — password for `/admin` (required)
- `NEXT_PUBLIC_MAIA_API_KEY` — Maia Mechanics chart API key (optional; falls back to `public/fake-mmi-response.json` when unset)
- `NEXT_PUBLIC_BOOKING_URL` — Google Calendar / Calendly link (checked into `.env`)
- `RESEND_API_KEY` — Resend API key for sending email
- `RESEND_WEBHOOK_SECRET` — Resend webhook signing secret (for bounce/complaint handling)
- `CRON_EMAIL_ENABLED` — set to `true` to enable the automated cron; anything else = cron returns early. Admin manual sends are always live (they bypass this flag). Omit `RESEND_API_KEY` in `.env.local` to prevent any sends during local development.
- `EMAIL_FROM` — sender address (default: `Live Correctly <hello@livecorrectly.com>`)
- `APP_URL` — public URL for unsubscribe links (default: `https://www.livecorrectly.com`)
- `CRON_SECRET` — Vercel cron authorization secret
- `STRIPE_PAYMENT_SECRET_KEY` — Stripe restricted key (Checkout Sessions write, Prices read) for the site's own checkout (Your year ahead); without it /year-ahead can't show prices or check out
- `NEWSLETTER_TEST_EMAIL` — recipient of newsletter test sends; must be a subscriber with a chart (default: `shawn.lauzon@gmail.com`). Separate from `ADMIN_EMAIL`, which receives admin notifications.

## Stack
- **Neon** (serverless Postgres) for data. Raw SQL via `@neondatabase/serverless` — no ORM.
- Analytics: **GA4** via a shared `track()` wrapper in `lib/analytics.ts`. Funnel events: `form_start`, `chart_generated`, `generate_lead` (key event — fires after subscriber save), `book_consultation_click`, `begin_checkout` (click to Stripe: guide and pay-first offers), `purchase` (thank-you pages, once per Stripe session), `purchase_details_on_file` (a buyer's email already has birth details; `product`: `starter` or the offer id), `schedule_click` (pay-first thank-you page's "Pick your time"), `lightbox_open` (a lightbox link opened on a web issue or lead magnet; `slug`, and `issue` on an issue only, so lead magnets stay out of per-issue reports), `austin_local_answer` (a reader answered the Austin page; `local`), `year_ahead_step` (a Your year ahead funnel page was seen; `step`: `offer` or `add_on`; with `begin_checkout` and `purchase` it shows where people drop off). `generate_lead` carries `page` (`work`, `design` or a lead magnet's slug) and `utm_source`; `lead_magnet_view` (a known reader's lead magnet rendered; `page`: the slug, `source`: `email_link` from a `?s=` link or `remembered` browser — tells returning readers from fresh sign-ups, which fire `generate_lead` then `lead_magnet_check_inbox`); `lead_magnet_check_inbox` (the "check your inbox" screen showed after a lead-magnet sign-up; `page`); `chart_link_request` (`location`; on a lead magnet's "Already signed up?" `location` = `lead_magnet` and `page` = the slug). Import `track` from `@/lib/analytics` wherever needed. **Maintain best-in-class GA4 implementation**: Consent Mode v2 (all 4 types declared), events fire only after the action they describe succeeds, no UTM params on internal navigation, every meaningful user action has a named event. When adding new features, add appropriate GA4 events and keep the consent/privacy model intact.

## Data model
Rename target: `subscribers` (the old name `charts` is misleading — a row is a person who has a chart, not a chart).

```
subscribers
  id              uuid pk
  email           text unique
  first_name      text
  last_name       text null          -- optional; don't gate anything on it
  birth_input     jsonb not null       -- { date, time, timeUnknown, city, country }
  chart           jsonb              -- engine output, VERBATIM. identity fields never go in here.
  birthdate       timestamptz generated  -- moment of birth in UTC, read from chart.meta.birthData.time.utc; noon local when birth_input.timeUnknown
  next_step       int default 0      -- next email to send (0 = welcome0 is next, 4 = welcome done, 4+ = newsletter progression)
  email_status    text default 'active'  -- active | unsubscribed | bounced | complained | failed | suppressed
  email_status_at timestamptz null
  unsub_token     uuid default gen_random_uuid()
  created_at      timestamptz default now()
```

Rules:
- `chart` holds the **entire engine output as-is** — type, authority, profile, definition, centers, channels, gates, planetary activations, all of it nested however the engine nests it. No shredding into columns/tables.
- `subscribers.page` (where the sign-up came from) is `'work'`, `'design'` or a lead magnet's slug at sign-up time (migrations 040, 041; `lib/attribution.ts`).
- Person facts (name, email) are **columns**. Chart facts are **JSONB**. Keep that boundary clean — if the engine is re-run, the whole `chart` blob is regenerated wholesale, so nothing else can live inside it.
- Mirror the engine's output shape as a **TypeScript type / Zod schema**, validate on read → typed templates despite opaque JSONB.
- **No denormalization** at this scale (150 rows now, <1000 expected). `where chart->>'type' = 'Projector'` is instant without an index. Only if a specific field ever needs indexing, add a Postgres **generated column** off the JSONB path — never go back to columns+joins.

## Design system
Do not invent new visual style. Use these tokens; the two reference HTML files are the source of truth for layout and feel — **port them into components, don't regenerate from a prompt.**

Colors (source of truth: `app/globals.css` — read it there; emails need inline hex, so copy from it):
```
--ground:#FAF8F4  --ink:#12262A  --ink-soft:#45585B
--stone:#D8D2C6  --stone-line:#C9C2B4
--plum:#8C4A6B  --plum-soft:#F0E6EB
--action:#0F6F65  --action-hover:#0B5A52
```
`globals.css` also keeps backward-compat aliases (`--grape`, `--paper`, `--muted`, `--line`, `--marigold`, `--coral`, …) for older pages. Don't use them in new work, and never use the old grape purple (`#6A4BD6`) or the old ink (`#221B3D`).
Fonts (source of truth: `app/layout.tsx`, exposed as `--display` / `--body` / `--narrative` in `globals.css`):
- **Fraunces** (serif) — display / headings
- **Karla** — body / UI
- **Source Sans 3** — narrative prose (the web newsletter reader)

Emails don't use the site fonts: most clients (Gmail, Outlook) ignore web fonts, so every email uses Georgia headings and Helvetica body text, from `lib/email/fonts.ts`. No web-font links in emails.

Signature elements (use sparingly, they carry the personality): a slow "breathing" aura orb behind the hero wordmark, and a marigold **highlighter swipe** under one hero word. Aesthetic is **fun but semi-professional** — deliberately not the cream+terracotta AI-default look, and not stock shadcn.

CSS gotcha we already hit twice: don't let a `.wrap` (or similar) `padding` **shorthand** override element vertical padding — a class beats an element selector on specificity and silently zeroes it. Split horizontal/vertical, or raise specificity (`footer.wrap`).

Reference files (place them in the repo, e.g. `/design-reference/`):
- `solopreneur-landing.html`
- `see-your-design.html`

## Pages / structure
- **Landing (`/`)**: hero *"A business designed around you"* → 3 outcome sections under *"What changes for you"* (Decisions / Marketing / Profit) → *"Hi, I'm Shawn"* bio → team hand-off band (*"Working together on a team?"* → workcorrectly.com) → closing CTA → footer.
- **`/see-your-design`**: birth-details form (name, email, date, time, city — with an **"I'm not sure of my exact time"** escape hatch). Email is checked for duplicates before chart generation; duplicate emails are blocked.
- **`/see-your-design/[id]`**: chart display page — renders the bodygraph image and a 10-field readout (Type, Career Design, Strategy, Inner Authority, Decision-making Strategy, Profile, Definition, Assimilation Style, Signature/Not-Self themes).
- **`/admin`**: password-protected subscriber list + `[id]` detail view.
- **`/<slug>` (lead magnets)**: a personalized page written in the newsletter editor, at its own top-level address (e.g. `/get-clients`): the landing view (title, landing pitch, sign-up form, "Already signed up?") for unknown visitors, the reader's own body for known ones. See *Lead magnets* under Email pipeline.

CTA hierarchy: **primary = "See how you're designed"** (free chart, low friction). **Secondary = "Book a conversation."** The free chart leads; booking is the deeper step.

## Chart engine
The chart is generated via the **Maia Mechanics API** (external HTTP call from the client). The `lib/hd-chart/` module is a read-only interpreter that extracts human-readable labels (type, strategy, authority, etc.) from the raw API response — it does **not** calculate anything itself. Do not rewrite it; call it.

When `NEXT_PUBLIC_MAIA_API_KEY` is unset (local dev), the form falls back to `public/fake-mmi-response.json`.

## Copy / voice
- Plain, direct, **outcome-framed**. Not cute, not stylized. Fewer, stronger items beat comprehensive lists.
- Human Design is **named explicitly** here (unlike Work Correctly, where it's unnamed on the front door).
- The three value props are **outcomes, not information** ("Make your own calls with confidence…", not "learn how decisions work").
- Reminder: copy is authoritative — propose changes, don't overwrite.

## UTM conventions
Follow Google's standard so GA4 auto-groups into the correct default channel:
- `utm_medium=email` — always `email` for any email send
- `utm_source` — the brand sending the email (`livecorrectly` or `workcorrectly`)
- `utm_campaign` — the specific send (e.g., `welcome_series`, `station_austin_followup`)

Use `utm_source=workcorrectly` when linking to livecorrectly.com from Work Correctly emails.

The one exception is a reader sharing an issue with a friend (`lib/newsletter/share.ts`): that link isn't one of our sends, so it's tagged `utm_source=reader_share&utm_medium=referral&utm_campaign=newsletter_<n>` and lands in GA4's Referral channel.

## Email pipeline
**List** = Neon. **Send** = Resend. **Templates** = React Email (`emails/` — templates only; sending/rendering logic lives in `lib/email/` and `lib/newsletter/`).

- **Kill switch**: the automated cron only runs when `CRON_EMAIL_ENABLED=true`. Admin manual sends (from `/admin/[id]`) bypass this flag — they always send if `RESEND_API_KEY` is set. Omit `RESEND_API_KEY` in `.env.local` to prevent any sends during local development.
- **Sole call site**: `lib/email/send.ts` is the only file that calls `resend.emails.send()`. All emails go through `sendEmail()`, which checks `canSendTo()` (subscriber must be `active`; `sendTransactionalEmail()` skips this — its caller decides eligibility, and unsubscribed people may still receive an email they explicitly requested), sets `List-Unsubscribe` / `List-Unsubscribe-Post` headers, and renders the React component to HTML.
- **Welcome series**: 3-day drip (career type → signposts → invitation). Templates are in `emails/welcome[1-3].tsx`. Each receives `firstName`, `chart` (flat `EmailChartData` from `parseChartForEmail()`), and `unsubscribeUrl`.
- **Daily cron**: Vercel Cron (`/api/cron/daily-emails`; schedule lives in `vercel.json`). Queries active subscribers with `next_step` between 1 and `WELCOME_SERIES_LENGTH`, sends the email at `next_step`, advances `next_step`. Extensible for future per-subscriber emails (birthday, milestones).
- **Newsletters**: an admin schedules each issue via `POST /api/admin/newsletters/schedule` (other newsletter admin routes live under `app/api/admin/newsletters/`). Cadence is weekly (weekday + time in `newsletters`); "Regular time" comes from `nextRegularSendAt()` (`lib/newsletter/cadence.ts`). The audience is subscribers with `next_step` = the issue, routed by `planAudience()` (`lib/newsletter/audience.ts`): existing persistent segment (stragglers added), multiple segments merged into the oldest (UI confirms first), a new date-named persistent segment, or — under `SEGMENT_MIN_SIZE` with no segment — individual scheduled emails. Completion is decided from Resend's own send status by `finalizeDueSchedules()` (`lib/newsletter/finalize.ts`), run when the admin newsletter list loads and by the daily cron: it atomically marks the schedule `sent` and sets the segment's `next_issue` to the following issue. Never infer completion from per-recipient `email.sent` webhooks — skipped recipients (unsubscribed/suppressed) never send one.
- **One-off issues**: an issue's "Send as" setting (editor) is *Series issue* or *One-off*; "New one-off" on the Newsletters page creates one. A one-off is an ordinary issue in `newsletter_issues` (`one_off = true`) with the same editor, personalization, test send, schedule/cancel/finalize flow, except that its email has no Permission Slip masthead and no automatic newsletter library block (`renderNewsletterEmail()` requires `oneOff` so every send path decides). Instead the library block is an ordinary block in a one-off's body, so leaving it out is just deleting it in the editor, with nothing stored: a new one-off starts with it, an issue that becomes a one-off gets it before its first h1/h2, and one that becomes a series issue loses it (`lib/newsletter/one-off-library-block.ts`) — but scheduling skips `planAudience()` and asks for an audience on the schedule route: either one or more persistent segments (`segmentIds`) — one broadcast per segment, all at the same send time, each with its own schedule row (cancel removes them all), to that segment's contacts who can receive newsletters — or **Everyone** (`everyone: true`) — one broadcast to every subscriber who can receive newsletters (`getAllNewsletterSubscribers()`), through a temporary Resend segment (`everyone_<number>_…`, schedule kind `everyone`). Resend limits segments, so no persistent segment is ever created for a one-off, and the temporary one is removed when the send is finalized or cancelled (`removeEveryoneSegment()`); until then it holds a segment slot, so test sends and new cohort segments can fail. One-offs are numbered from `ONE_OFF_NUMBER_BASE` (`lib/newsletter/one-off.ts`), so their numbers are never a `next_step` or a segment's `next_issue`: the existing guarded advances are no-ops and the series stays contiguous. Like a series issue, a one-off is on the web only when it has a slug; the library lists it among the series issues by send date (`getWebNewsletters()`). They can't be reordered, and deleting one renumbers nothing. Toggling the setting (`POST /api/admin/newsletters/[number]/one-off`, `setNewsletterIssueOneOff()`) moves an unsent issue to the end of the other range and gives it a new number. Always decide "is this a one-off" from the `one_off` column, never the number range.
- **Reordering issues**: unsent issues (no sends, no schedule rows) can be moved up/down on the Newsletters admin page (`POST /api/admin/newsletters/[number]/move` → `swapNewsletterIssues()`). Numbers are slots: the swap moves content, while `next_step`, segments' `next_issue`, and schedules stay on the number. Blocked if any issue has an engagement conditional (`newsletter_<n>.…`) on either number.
- **Newsletter notes**: dated notes (`newsletter_notes`, managed on the Newsletters admin page via `/api/admin/newsletters/notes`) are rendered above the issue body of any newsletter sent on that date in the publication timezone (`lib/newsletter/notes.ts`). The note is baked in at schedule time. Test sends use the next regular send day's note, admin manual sends use today's, and the editor preview shows the earliest note dated today or later. Notes never change the inbox preheader, which is always the issue's `preview`.
- **Time-dependent values**: the nearest milestone (`nearest_milestone`, …) and the yearly cycle (`yearly_cycle`: Month before Design / Design to birthday / Month after birthday / Other, from `getYearlyCycle()` in `lib/yearly-cycle.ts`; `time_from_birthday`: the time since the birthday in the month after it, otherwise until the next one, as whole calendar months then days, e.g. "4 months, 3 days", "24 days") are worked out **as of the send time** when scheduling (dynamic sections, derived values, individual emails); a test send uses the next regular send time, like notes. Everything else (web view, previews, admin manual sends) uses now. In conditions, Time to Nearest Milestone is compared with < or > against an amount in days, months or years (`nearest_milestone_months < 6`, from the number variables `nearest_milestone_days/_months/_years`; `DURATION_FIELDS` in `lib/newsletter/condition-syntax.ts`); it counts either direction, so pair it with Nearest Milestone Timing. They are deliberately **not** shared contact properties (`TIME_DEPENDENT_VARS` in `lib/newsletter/resolve.ts`): a contact holds one value per property, so a later sync would overwrite it before a scheduled broadcast goes out. In a broadcast, `{{ time_from_birthday }}` becomes a property of the issue (`n<id>_<NN>_time_from_birthday`). Calendar days are counted at the birth time zone's offset. The birth and Design times come from the record's meta, so parse stored charts with `parseChartRecordForEmail(record)`.
- **"Just for you" block**: the editor's "Just for you" slash command wraps the paragraph it's typed in (more blocks can go inside) in the "Just for you" box for every reader, with no condition, e.g. a paragraph using `{{ decision_making_strategy }}`. It saves as `[[just-for-you]]` … `[[/just-for-you]]` markers; `boxJustForYouBlocks()` (`lib/newsletter/just-for-you.ts`) draws the box, from `resolveNewsletterHtml()` (web, previews) and `resolveSubscriberLinks()` (every email path).
- **Postscripts**: may use variables like the body (`lib/newsletter/postscripts.ts`), and links: the link button beside each P.S. box links the selected words to an address, including `{{local_url}}`, `{{library_url}}` and `{{share_url}}`; every path fills P.S. links in per reader exactly like the body's (`resolveSubscriberLinks()`). Not conditions: saving an issue whose P.S. has `{% if %}` is refused (conditional text belongs in the body). Web, previews and individual emails resolve the variables per reader. In a broadcast, each P.S. that uses them becomes an issue property (`n<id>_<NN>_ps<N>`) holding that reader's whole P.S., rendered at schedule time as of the send time, with names and links already filled in (Resend doesn't fill placeholders inside a property's value).
- **Library link**: `{{library_url}}` as a link's address in the newsletter editor resolves to the reader's newsletter library (`replaceLibraryUrl()`, `lib/newsletter/library-block.ts`): `/newsletter?s=<id>` + email UTMs in email, plain `/newsletter` on the web. It's in `TEMPLATE_VARS` (`lib/newsletter/resolve.ts`), which are wrapped in `{% raw %}` before Liquid renders so they survive to the replacement step.
- **Austin link**: `{{local_url}}` as a link's address in the editor (`lib/newsletter/local-link.ts`) opens the reader's "Are you in or near Austin?" page, which asks whether they want Austin-specific emails (`/austin`): `/austin?s=<id>` + email UTMs in email, plain `/austin` on the web (the page falls back to the remembered subscriber). Opening the page saves nothing, since email link scanners open every link; the reader's button press (`POST /api/subscribers/[id]/austin`, `setAustinLocal()`) saves `austin_local`, and their latest answer replaces any earlier one, including the sign-up checkbox. The page asks the same consent as the sign-up checkbox (Austin-specific emails about local events) and says the email is never given or sold to anyone else. In `TEMPLATE_VARS` like `{{library_url}}`.
- **Your year ahead link**: `{{year_ahead_url}}` as a link's address in the editor (`lib/newsletter/year-ahead-link.ts`) opens the Your year ahead offer: `/year-ahead?s=<id>` + email UTMs in email, plain `/year-ahead` on the web. In `TEMPLATE_VARS` like `{{library_url}}`. The funnel (`lib/year-ahead.ts`): offer page (`/year-ahead`) → Guided add-on page (`/year-ahead/add-on`) → `POST /api/year-ahead/checkout` creates a Stripe Checkout Session server-side (year-ahead price, plus the Guided add-on price if chosen; promotion codes allowed; a known reader's email prefilled and their id as `client_reference_id`) → `/work-with-me/thanks?offer=year-ahead&session_id=…&s=<id>`, which reads the order back from Stripe to show the booking links (Guided first when added). Prices shown are read from Stripe; draft copy is in `app/(public)/year-ahead/copy.ts`, marked NEW COPY.
- **Editor chart if-thens** (BG5 terms; computed from the stored chart in `lib/hd-chart/channel-facts.ts` → `parseChartForEmail()` → `buildLiquidContext()`; conditions are `LIST_FIELDS` in `lib/newsletter/condition-syntax.ts`, fields in `EMAIL_FIELDS`): *Strength* (any single channel by BG5 name: has, consciously / has, unconsciously / has / doesn't have), *Communication & Action connected to* (a Function whose center a defined channel joins **directly** to the Throat: connected, consciously / connected, unconsciously / connected / not connected; one Function can be both when several channels join it), *Motor connected to Throat* (a motor that reaches the Throat along **any path** of defined channels; has / doesn't have), *Strength themes* (Empowerment / Sharing / Support: has / doesn't have), *Throat voice* (has voice / doesn't have voice) and *Conscious Mercury Trait* (the BG5 trait of the personality Mercury's gate). Variables `{{ throat_voices }}` (joined with ", ", e.g. "I lead, I remember") and `{{ conscious_mercury_trait }}`. Voice conditions test the array `throat_voice_list`, never the joined text, so "I know" doesn't match "I know I can try". **Channel consciousness rule**: a defined channel is conscious when *both* its gates have a personality (black, `activation` 1) activation; otherwise (a gate red-only) it is unconscious. Unknown birth time uses the noon chart as-is. None are time-dependent. The Throat voices table is in `lib/hd-chart/constants.ts`; read the other tables (`channelStrengths`, `gateToCenter`, `gateTraits`) from there, never copy them.
- **Lead magnets**: a lead magnet is a `newsletter_issues` row with `lead_magnet = true` (plus a `landing_pitch`), numbered from `LEAD_MAGNET_NUMBER_BASE` (`lib/newsletter/lead-magnet.ts`) so it never takes a series or one-off number. It is never sent, scheduled, tested, reordered or in the library: every series/library/schedule query filters `NOT lead_magnet`. Always decide "is this a lead magnet" from the `lead_magnet` column, never the number range. Its address is its slug, served at `/<slug>` by the dynamic route `app/(public)/[leadMagnet]/page.tsx`; saving a slug is refused when it's malformed or clashes with `RESERVED_SLUGS` (`lib/newsletter/lead-magnet-slug.ts`; `tests/lead-magnet-slug.test.ts` fails when a new top-level route isn't listed, so add it there) or with another lead magnet's (any publication: `/<slug>` is site-wide) or issue's current/old slug. Renaming keeps the old address: it redirects (`old_slugs`), keeping `?s=` and UTMs; the redirect is a temporary 307, since renaming back to an old slug is allowed and a cached permanent redirect would loop. Any other unknown top-level path 404s. **Who is reading** (`resolveLeadMagnetReader()`, `lib/newsletter/lead-magnet-reader.ts`): a `?s=<id>` link wins over the remembered browser; a known reader sees the body rendered per reader through the web pipeline (`renderIssueBodyForWeb()`), with `for <name>` under the title and a link to their design; a remembered browser whose `email_status` is `bounced` or `complained` gets the landing view (from a `?s=` link they still count: the email arrived); no `?s=`, an unknown or malformed id, no chart or an unreadable stored chart → landing view, never an error. The landing view is the `ChartForm` with `page` = the slug plus "Already signed up?" (`ChartLinkRequest`, `location="lead_magnet"`). **Sign-up**: the form saves the subscriber as usual (welcome series unchanged), shows "check your inbox" in place and does **not** remember the browser, so reloading shows the landing view; the response carries no subscriber id (it would open `/<slug>?s=<id>` without proving the email); the server emails the link (`/<slug>?s=<id>` + email UTMs, `utm_campaign=chart_link`) through `requestChartLink({ leadMagnetSlug })` (`lib/email/chart-link.ts`, transactional, From `EMAIL_FROM`) from `POST /api/subscribers`; a failed or skipped send is logged and the sign-up still succeeds. "Already signed up?" and the duplicate-email prompt in the full form send the same link via `POST /api/subscribers/chart-link` with `leadMagnetSlug` (still `{ ok: true }` regardless; rate limit and eligible statuses unchanged). Every chart-link send claims the rate limit before sending; a failed send releases the claim (`releaseRepeatableEmailSend()`), so trying again works at once. **Admin**: the "Lead magnets" list with "New lead magnet" on `/admin/newsletters/[id]` (`app/api/admin/lead-magnets/`); opening one uses the issue editor with an Address (slug) field and a Landing pitch, and without Send as, schedule, test send, P.S. boxes, share line or move; the preview shows it as the chosen reader sees it on the web (`leadMagnet: true` to the preview route). Visitor-facing placeholder wording is marked `NEW COPY` (`app/(public)/[leadMagnet]/copy.ts`). Not yet: including a lead magnet in an issue.
- **Share link**: a reader who forwards their own email passes on their personalized links (including unsubscribe), so issues offer a share link instead (`lib/newsletter/share.ts`): a `mailto:` that opens a new email holding the issue's public web address, with no subscriber id. Every issue with a slug gets an automatic share line below the postscripts (`shareFragment()` via `injectEmailChrome()`; `renderNewsletterEmail()` requires `share` so every send path decides). In the editor, the "Share link" slash command (or `{{share_url}}` as any link's address) places one in the body; without a slug it shares the newsletter index. Copy lives in `SHARE_COPY`. `{{share_url}}` is in `TEMPLATE_VARS` like `{{library_url}}`.
- **Newsletter replies**: broadcasts are sent From `shawn@EMAIL_DOMAIN_BROADCAST` (no Reply-To); that domain's MX is Resend inbound. The `email.received` webhook records a `reply` event, then `forwardInboundReply()` (`lib/email/send.ts`) forwards the message (with attachments) to `EMAIL_FROM` so it looks like a direct message: original subject/body, the sender's name as the From display name (address stays on the verified notifications domain), Reply-To = the original sender. Skips mail from `EMAIL_FROM` itself and `Auto-Submitted` mail. Do not set a Reply-To on broadcasts — it would bypass Resend and kill reply tracking.
- **Lightbox links**: words in an issue's body or P.S. can link to an uploaded image ("Upload image" in the editor's link pop-ups; the image button beside each P.S. box wraps the selected words). The link's address is the image itself (`<own host>/i/…`, `isUploadedImageUrl()` in `lib/newsletter/image-link.ts`), so nothing is stored and email is unchanged: there the image just opens in the browser. On the web issue page and in the editor's preview, `LightboxLinks` (`components/lightbox-links.tsx`) opens such links in a lightbox (`lightbox_open` is tracked only on the web); any link to an uploaded image does this, and modified clicks (cmd/ctrl/shift/middle) are left to the browser.
- **Admin browser**: signing in to /admin sets an `lc_admin` flag cookie (`lib/admin-marker.ts`; sign-out removes it). The preview shows issues as particular readers, so following a link from it opens that reader's personalized page: with the flag, pages still show their content, but nothing changes for them. Their Austin answer, resubscribe and series restart aren't saved (the route answers `{ ok: true, adminPreview: true }` and the page says so). Their unsubscribe link leaves them subscribed. Purchase reports send no confirmation. Checkout and buy links don't fill in or attach the reader (Stripe Link would text them). The browser never remembers a reader, and `getRememberedSubscriberId()` is null. The flag is not a credential: it only stops things happening. Analytics also skip the admin browser, preview views (`?preview=true`) and non-live hosts (`lib/analytics-exclusion.ts`: Vercel Web Analytics via `SiteAnalytics`, GA4 page views and `track()`).
- **Admin manual send**: `POST /api/admin/subscribers/[id]/send-welcome` with `{ step: 1-3 }`. Sends a specific welcome email without advancing `next_step`. Requires admin auth. Returns 422 if subscriber is not active.
- **Personalization**: templates branch on chart type booleans (`isGenerator`, `isProjector`, etc.) and pull content from maps in `emails/content.tsx` (strategy writeups, authority writeups/tips keyed by authority type).
- **Compliance**: `List-Unsubscribe` header + footer link in every marketing email (welcome series, newsletters). Transactional emails a subscriber requests (`sendTransactionalEmail()`, e.g. the chart-link email) carry neither and are sent From `EMAIL_FROM`; requesting one never re-subscribes anyone. Resubscribing happens only on the person's own click of the web "Resubscribe" prompt (`lib/email/resubscribe.ts`, recorded as a `resubscribe` event) — never ask unsubscribed people to resubscribe by email (in the UK/EU that request is itself marketing); `GET /api/unsubscribe?token=<uuid>` and `POST` (RFC 8058 one-click); physical address in footer; bounce/complaint webhook at `/api/webhooks/resend` updates `email_status`.
- **Content maps**: `emails/content.tsx` holds `strategyWriteups`, `authorityWriteups`, `authorityTips` — ported from the old `WelcomeCampaignText.tsx`. Use `lookupByAuthority()` to handle casing normalization.
- Free-tier notes: Resend = 3,000/mo, 100/day, 1 domain. Neon free = 0.5GB/branch.

## Old repo
The old app repo is at `/Users/shawn/Development/github/fractalhumandesign`. Reference it when migrating templates, copy, or logic from the previous system.

## Workflow
- **Never commit until Shawn explicitly says to.** At a working checkpoint, say it's ready and propose a commit message, then wait.
- Prefer verifiable targets ("form posts to Neon and the row appears") over open-ended "build the app."
- When in doubt, choose the simpler option — this project's whole thesis is that the old version was too complex.
