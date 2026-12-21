# Lead magnets ("How you're built to get clients") — design

## Why

Shawn speaks at the Austin Soulpreneurs meetup. He wants a free, personalized **lead magnet** — **"How you're built to get clients"** — that he can promise from the front of the room. Because it's written for each person's design, the only way to get yours is to sign up (which also subscribes you to the newsletter and gives you your design), and only people who give a working email address get it.

Shawn writes it in the existing newsletter editor with the same Liquid if-thens. The if-thens it needs that the editor lacks are added **to the editor permanently**, so any future issue or lead magnet can use them.

Readers read it **on their phones**.

Terminology: Shawn calls these **lead magnets** — in admin, code names where practical, and all conversation. Not "sheet", not "page".

## Goals

1. **Lead magnets**: a new kind of item, stored and edited like a newsletter issue, but served at its own top-level address (e.g. `livecorrectly.com/get-clients`), never under `/newsletter`, never in the newsletter library, never sent as an email.
2. **One address does both jobs**: an unknown visitor sees the landing view (title, landing pitch, sign-up form, "Already signed up?"); a known reader sees their own personalized lead magnet, with their name at the top.
3. **The email is proven before the lead magnet is shown.** Signing up shows a "check your inbox" screen and emails a link; the lead magnet opens only from that link (or for a browser that already knows the reader). Shawn: "I only want people to get this who gave proper email addresses."
4. **Already signed up → one step**: giving just their email address emails a link that opens the lead magnet for them.
5. **New editor if-thens / variables** (BG5 terms) — listed under *Editor additions*.

## Non-goals

- **Including a lead magnet in a newsletter issue** — left out for now (Shawn). Designed later; nothing here should make it harder (lead magnets live in `newsletter_issues` and render through the same pipeline, so a later "include" can expand one into an issue body).
- No login or accounts (Shawn: "no for now").
- Emailing a lead magnet directly.
- Showing an example/sample version of a lead magnet to unknown visitors (Shawn chose the landing view only).
- Changing how Career Type is decided. It comes from the chart engine (Maia), which applies "Express Builder = defined Sacral + a motor connected to the Throat" — confirmed against every Builder subscriber in the database and the rule Shawn quoted.

## Anti-goals

- A second, parallel content system (own table, own editor). Lead magnets reuse `newsletter_issues`, the editor, the resolve pipeline and the web renderer.
- Any `/newsletter/<slug>` URL for a lead magnet — not even a redirect target that exposes it as a newsletter.
- Writing copy. All visitor-facing text is Shawn's; any placeholder text in code is marked `NEW COPY` for him to replace.

## Approaches considered

- **A. One-off issue under `/newsletter/<slug>`** — reuses everything, but the address is under `/newsletter` and it lands in the library. Rejected by Shawn ("FOR SURE" not under newsletter).
- **B. New content type** with its own storage, admin and page — duplicates storage, previews and personalization. Rejected (parallel feature; Shawn's "integrate, don't fork" rule).
- **C. Written in code** (content maps like the welcome emails) — Shawn couldn't edit it in the editor. Rejected.
- **Chosen: A's storage and editor, its own address.** A lead magnet is a `newsletter_issues` row marked as a lead magnet, served at `/<slug>`.

## Data

- Migration (next number, `041_…`): add to `newsletter_issues` a way to mark a row as a lead magnet (builder's call: `kind text` with a check, or a boolean like `one_off`). Always decide "is this a lead magnet" from that column, never the number range — same rule as one-offs.
- Lead magnets need numbers that are never a `next_step` or a segment's `next_issue`; take them from the one-off range (`ONE_OFF_NUMBER_BASE`) or a separate base (builder's call). They can't be reordered, scheduled or sent; the schedule and test-send routes refuse one.
- A lead magnet has an editable **landing pitch**: the 2–3 sentences an unknown visitor sees above the sign-up form, saying what it is and why to sign up. New column in the same migration, edited on the lead magnet's editor screen, so a second lead magnet needs no deploy. The OG description reuses the issue's `description`.
- **Address** = its `slug`, served at `/<slug>`. Saving is refused when the slug clashes with another lead magnet's slug (current or old) or with anything that answers at the top level of the site: `app/` route folders (`austin`, `guide`, `design`, `work`, `newsletter`, `see-your-design`, `admin`, `api`, …), `next.config` redirects/rewrites (`/chart`, `/see-your-design`, `/i`), `public/` top-level folders, metadata routes (`robots`, `sitemap`, `icon`, OG images), and others (`r`, `test`). The `app/` tree isn't readable at runtime on Vercel, so the list is generated at build time, or a test fails when a new top-level route isn't reserved.
- Renaming a slug keeps the old address working (redirect, like issues' `old_slugs`).
- `subscribers.page` has `check (page in ('work','design'))` (migration 040). The same migration widens it so a sign-up from a lead magnet records `page = <its slug at sign-up time>` (builder's call on the exact constraint; values still pass the attribution validator).
- Lead magnets belong to the existing publication (`newsletter_id` is NOT NULL).
- Shawn runs the migration (Neon MCP is read-only).

## Admin

- On the publication's admin page (`/admin/newsletters/[id]`): a separate **"Lead magnets"** list with **"New lead magnet"**. Opening one uses the same editor, plus the landing pitch field. Not shown: "Send as", schedule, test send, P.S. boxes, share line, move up/down.
- Editor preview shows it as the chosen reader would see it on the web.

## The lead magnet's address (`/<slug>`)

- **Known reader**: render the body through `resolveNewsletterHtml()` (web mode) for that reader, in the newsletter web page's reading layout (Source Sans 3 narrative font), phone-first. No P.S., no share line, no library block, no "example version" callout. "Not you?" link as elsewhere. Admin-browser rules apply unchanged.
  - **Name at the top**, automatically, under the title: `for <name>` (placeholder wording, marked `NEW COPY`; Shawn will replace it). Name = first + last name, or first name alone when there's no last name. `{{first_name}}` still works in the body.
  - A visible link to their design (`/see-your-design/<id>`; label is Shawn's copy).
- **Who counts as known**:
  - Arriving with `?s=<id>` from an emailed link → known, and the browser is remembered from then on.
  - Browser already remembers them (cookie from earlier) → known, lead magnet shown immediately — **except** when their `email_status` is `bounced` or `complained`: then the landing view, and they must use "Already signed up?" (my call; an address known not to work hasn't proven itself).
  - Subscriber without a chart (chart is nullable) → landing view. Builder: confirm no crash path.
- **Unknown visitor — landing view** (phone layout):

  ```
  How you're built to get clients
  <landing pitch>
  [ the existing sign-up form ]
  Already signed up?  [ Email ]  [ Email me my link ]
  ```

  - The form is the existing `ChartForm` with `page = <slug>` (attribution and the Austin checkbox recorded as on `/work` and `/design`).
  - "Already signed up?" is an email field and a button, nothing else (`ChartLinkRequest`); it sends a link to this lead magnet.
- Open Graph / Twitter preview with the title (reuse the landing pages' OG pattern).

## Signing up (email first)

- `ChartForm` on a lead magnet saves the subscriber as today (welcome series etc. unchanged), then shows a **"check your inbox"** screen in place instead of routing to `/see-your-design/[id]`. It **does not** remember the browser — reloading shows the landing view again. (Today's form remembers on save; a lead-magnet sign-up must skip that.)
- Immediately after the save, the server sends the **lead-magnet link email**: transactional (`sendTransactionalEmail()`, like the chart-link email), From `EMAIL_FROM`, greeting by first name, with a link to `/<slug>?s=<id>` + email UTMs. Builder's call whether this is the chart-link email in a lead-magnet mode or its own template; one template is preferred. Wording is Shawn's (`NEW COPY`). It must not be blocked by the chart-link rate limit for a brand-new subscriber.
- "Check your inbox" screen: reuse the chart page's existing "check your inbox… drag it to Primary" wording, adapted to say their link is in it (`NEW COPY` for the adapted parts).
- Someone who enters an email that's already on file in the full form is offered the same one-step "email me my link" (the form already blocks duplicates and offers `ChartLinkRequest`; here it must send the lead-magnet link).
- Unknown birth time: the new if-thens use the noon chart as-is, like existing fields (my call; a Moon-dependent channel or voice can be off for those readers).

## "Email me my link"

- `POST /api/subscribers/chart-link` gains an optional lead-magnet slug. `requestChartLink()` then emails a link to `/<slug>?s=<id>` + email UTMs (`utm_campaign=chart_link`) first; the chart link stays. Still answers `{ ok: true }` regardless; rate limit unchanged; eligible statuses unchanged (active, failed, unsubscribed).

## Editor additions (permanent, BG5 terms)

Available in every issue and lead magnet. All computed from the stored chart (channels, centers, planets with `activation` 1 = personality/black, else design/red) in `parseChartForEmail()` → `buildLiquidContext()`, with a field in `EMAIL_FIELDS` and the conditional UI (`condition-syntax.ts` parse/compose). Use existing constants (`channelStrengths`, `gateToCenter`, `centerIndexToFunction`, `gateTraits`) — no copied tables.

**Channel consciousness rule** (Shawn's): a defined channel is **conscious** when *both* gates have at least one personality (black) activation — black-only or striped. Otherwise (at least one gate red-only) it is **unconscious**.

1. **Strength** (single channel) — any of the 36 Strengths by BG5 name; operators: *has, consciously* / *has, unconsciously* / *has* / *doesn't have*.
2. **Communication & Action connected to** — a Function; true when a defined channel joins that Function's center **directly** to the Throat. Operators: *connected, consciously* / *connected, unconsciously* / *connected* / *not connected*. A Function joined by several channels can be both conscious and unconscious (both match); Shawn writes the unconscious branch differently ("you may not recognize this as you, but probably others do").
3. **Motor connected to Throat** — Energy Resource, Willpower, Emotional Intelligence or Drive & Stamina; true when that motor reaches the Throat along **any path** of defined channels (Sacral → G → Throat counts). Operators: *has* / *doesn't have*. (In the engine's data this is non-empty exactly for Initiators and Express Builders.)
4. **Strength themes** (circuits) — Empowerment / Sharing / Support (the `thematic` on `channelStrengths`); "has" = at least one defined channel with that theme. Operators: *has* / *doesn't have*. No defined channels → none.
5. **Conscious Mercury Trait** — BG5 trait (`gateTraits[g].trait`) of the personality Mercury's gate; dropdown of all 64 traits; also usable as `{{ conscious_mercury_trait }}`.
6. **Throat voices** — for every Throat gate the person activates (conscious or unconscious, in a channel or hanging), its voice. As text: `{{ throat_voices }}` → e.g. "I lead, I remember" (builder's call on joining; Shawn to check). As a condition: *has voice* / *doesn't have voice* with the voice as value. Voices from *The Definitive Book of Human Design*, p. 54, with "or not" dropped (Shawn), keyed by gate, BG5 trait shown in the editor:

   | Gate | BG5 trait | Voice |
   |---|---|---|
   | 62 | Details | I think |
   | 23 | Assimilation | I know |
   | 56 | Stimulation | I believe |
   | 16 | Skills | I experiment/identify |
   | 20 | Contemplation | I am now |
   | 31 | Influence | I lead |
   | 8 | Contribution | I can make a contribution |
   | 33 | Retreat | I remember |
   | 35 | Progress | I experience/feel |
   | 12 | Caution | I know I can try |
   | 45 | Gathering Together | I have |

Already in the editor and used as-is: Career Type, Definition (Communication & Action defined / undefined / open), Conscious/Unconscious Quality (Profile).

Because the additions are permanent, newsletter issues can use them too: in broadcasts the new values must reach Resend the same way existing chart conditions do (dynamic sections / derived properties); none are time-dependent. The sample chart (`lib/newsletter/sample-chart.ts`) and any lists that enumerate chart fields must include them.

## Analytics (GA4)

- `generate_lead` already carries `page`; a lead-magnet sign-up sends its slug.
- New events: a known reader's lead magnet renders (with `page`, and whether they came from the emailed link or a remembered browser); the "check your inbox" screen shows after a lead-magnet sign-up; the existing chart-link request event with `location` = the lead magnet. Fresh sign-ups must be distinguishable from returning readers. Builder names them; add them to CLAUDE.md's event list. Admin/preview exclusions unchanged.

## Open copy (Shawn writes)

- Landing pitch for "How you're built to get clients".
- The lead magnet's body (in the editor).
- The lead-magnet link email (after sign-up and on "email me my link").
- The "check your inbox" screen's adapted wording.
- The name line (placeholder `for <name>`).
- Label for the "see your design" link.

## Left to the builder

Migration column shape and number base; slug reservation mechanism (within the rules above); joining format for `throat_voices`; event names; exact layout within the existing design tokens. Everything else above is decided.
