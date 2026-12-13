# Landing pages for the free design signup — design

## Why

`/see-your-design` is the free design signup. Everyone lands on the same page whatever brought them, and a cold visitor gets a heading and a form with little reason to fill it in. Shawn's LinkedIn profile ("Stuck at work? I help individuals and teams make the most of what you're best at.") and his Instagram content bring people for different reasons. Two landing pages, each speaking to its visitor, with the same form and backend, fix both problems. Recording where each signup came from tells Shawn which route works.

## Goals

- `/work` (LinkedIn, people thinking about their work) and `/design` (Instagram and everyone else), each with its own heading, opening, three points and client quote; every other section shared.
- A visitor can sign up from the top without scrolling; everything below is for people who want to know more first.
- Each new subscriber records `utm_source`, `utm_medium`, `utm_campaign` and `page`.
- `/see-your-design` redirects to `/design`, so existing links keep working.
- Link previews (Open Graph + Twitter card, 1200 × 627 image) for `/`, `/work` and `/design`; each landing page's image carries its heading.

## Non-goals / anti-goals

- No changes to existing form fields (last name stays) apart from the Austin checkbox below, the chart engine, the welcome series or the newsletter.
- No accounts, no stored attribution beyond the subscriber row, no attribution history (first touch only).
- No "Human Design" label at the top of either page; it appears only in the questions and the bio.
- No "reading", "chart" or "profile" in front-facing copy on these pages.
- No invented slogans; Shawn's plain voice.

## Approaches considered

- **Source from the page** (`/work` → linkedin): rejected — `/design` serves Instagram *and* everyone else, so the page can't name the source.
- **Source from the referrer**: rejected — LinkedIn and Instagram in-app browsers often strip it.
- **`?src=` only**: Shawn's first idea; replaced by his decision below.
- **Chosen (Shawn's decision): UTM parameters**, stored per subscriber, with `?src=` as a short alias for `utm_source`, plus the landing `page`.

## Attribution (decided)

- Migration `migrations/040_add_subscriber_attribution.sql` adds nullable `utm_source`, `utm_medium`, `utm_campaign` (text) and `page` (text, check `page in ('work','design')`) to `subscribers`. Shawn runs it (Neon MCP is read-only). It also adds `austin_local` (below).
- Existing rows stay null (unknown) — not `direct`, which would be false.
- Values come from the landing page's query string. `?src=` is an alias for `utm_source`; if both are present, `utm_source` wins.
- Each value is trimmed and lowercased; a value not matching `^[a-z0-9._-]{1,100}$` is dropped (treated as missing). Validation lives in one shared module used by the client and re-applied by the API (the API never trusts the client).
- On a landing-page signup, missing `utm_source` becomes `direct`. `utm_medium`/`utm_campaign` stay null when missing.
- Values are read from `window.location.search` at submit time in `ChartForm` and posted with the signup, so the pages stay static.
- `ChartForm` takes a `page` prop (`'work' | 'design'`); without it (purchase thank-you pages) no attribution is sent and nothing is recorded — no `direct` either.
- Upsert: on email conflict, existing attribution is never overwritten (first touch wins).
- `generate_lead` gets `page` and `utm_source` params.
- Admin subscriber detail shows the four values.

## Privacy page (copy branch)

- "Email communication" becomes Shawn's approved wording: "I send you a short welcome series about your design, then a weekly letter, including offers timed to your design. Every email includes an unsubscribe link. We use Resend as our email provider."
- New item "Where you came from": "When you sign up, I note the link that brought you (for example, LinkedIn or Instagram) so I know which places people find me through."

## Austin checkbox (decided)

- Optional checkbox in `ChartForm`, unticked by default: "I live in or near Austin. Tell me about local events." Shown only when the form has a `page` (so on `/work` and `/design`, not on the purchase thank-you pages). Placement (builder's call): after birth place, just above the submit button.
- Stored as `austin_local boolean` (nullable, no default) in the same migration 040. Landing-page signups write `true` or `false`; null means never asked (existing rows, purchase signups).
- First answer wins: on email conflict the existing value is kept, like the attribution fields.
- Shown in the admin subscriber detail view.
- Not synced to Resend (out of scope).

## Pages

- Routes `app/(public)/work/page.tsx` and `app/(public)/design/page.tsx`, each a thin file passing a content object to a shared `LandingPage` component (and its section components) in `components/landing/`.
- Above the fold (builder's call, for Shawn to check): on wide screens the opening is two columns — heading and sentences on the left, the form on the right — so the submit button shows without scrolling. On phones the form can't fit under the heading, so the opening stacks (heading, sentences, then the form starting right below); "from the top" there means the form starts in the opening, not that it all fits.
- Section order: opening (heading, 2–3 sentences, form) → What you'll get out of it (3 points) → How it works → Who I am (photo + bio) → client quote → Questions → button scrolling back to the form.
- Copy: the brief's text verbatim, except the answer to "What will you do with my details?", which is Shawn's: "I use them to make your design and to send you emails, including offers timed to your design. I don't share or sell them." Also except the weekly letter's day, which keeps coming from the DB (`getNewsletterPublication` + `weekdayName`), as the current page does.
- Quotes: `/work` — "In the last three months of my time there, I've connected with more people than I ever did in the last 10 years." — Bi, engineering manager. `/design` — Korynn's: "It felt like a permission slip, not only to retreat but to do things in my business my way." — Korynn, Creative Director.
- Photo: reuse the existing photo used by `components/about.tsx`.
- Styling: existing tokens and components' look; no new visual style.
- Redirect: `next.config.ts` adds `/see-your-design` → `/design` (exact path; query string kept by Next), permanent (308) — builder's call: the old page is retired for good, and a permanent redirect hands its search standing to `/design`. `/see-your-design/[id]` is untouched. The existing `/chart` redirect points at `/design` and becomes permanent (308) too (Shawn's decision).
- Internal links to `/see-your-design` (nav, CTAs, newsletter CTAs, sitemap) point at `/design`. Links to `/see-your-design/[id]` are unchanged.
- The old `app/(public)/see-your-design/page.tsx` is removed (the redirect replaces it).

## Link previews

- Root layout sets `metadataBase` from `PRODUCTION_URL` (`lib/site-url.ts`) and `twitter.card = 'summary_large_image'`.
- `opengraph-image.tsx` (and twitter image) for `/`, `/work`, `/design`, generated with `ImageResponse`, size 1200 × 627: ground background, heading in Fraunces in ink, "Live Correctly" wordmark with plum "Correctly". Heading text read from the same content object the page uses (single source). Home image uses the home heading "You've tried it their way. Now do it yours."
- Each landing page sets its own title/description for previews.

## Branches

- `landing-pages`: the whole build above, with the brief's copy.
- `landing-pages-copy` (on top of it): changes to existing copy — the form's loading text "Reading your design…" → "Working out your design…" (Shawn's wording), and any of Shawn's later wording changes.
- Push both to GitHub; no merge.

## Left to the builder

- Component breakdown and CSS module layout.
- How the bottom button scrolls (anchor link to the form's id is fine).
- Test layout, following existing `tests/` patterns.
