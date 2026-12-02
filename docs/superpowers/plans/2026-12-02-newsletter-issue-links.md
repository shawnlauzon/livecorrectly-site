# Newsletter Issue Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A link from one newsletter issue to another goes out in email with the subscriber id and email UTMs, and the editor offers a picker for linking to an issue.

**Architecture:** One new pure module, `lib/newsletter/issue-link.ts`, recognizes ordinary issue URLs in rendered HTML and rewrites their `href`. It is called from the two existing link-resolution entry points, so every send path and the preview get it. The editor inserts an ordinary URL; there is no new syntax.

**Tech Stack:** Next.js App Router, TypeScript, Vitest, `@react-email/editor` (TipTap).

**Spec:** `docs/superpowers/specs/2026-12-02-newsletter-issue-links-design.md`

## Global Constraints

- **Never commit.** Each task ends at a checkpoint: all tests green, then propose the commit message and wait for Shawn.
- Run `pnpm test:run` (whole suite) before each checkpoint; after the last task run `pnpm build` then `pnpm lint`. Both must pass with no warnings.
- Email UTMs, exactly: `utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_<sending issue number>`.
- The site host comes from `PRODUCTION_URL` (`lib/site-url.ts`) and `process.env.APP_URL`. Never write `livecorrectly.com` as a literal in product code.
- No new GA4 events, no new template variable, no change to web-mode links, no change to other internal links.
- No DB access in `issue-link.ts`; it stays synchronous.
- "Link to an issue" is the only new user-visible copy. Do not add other wording.
- pnpm only.

## Review Focus

Each line has a test in the task named.

1. **Broadcast placeholder id** (`{{{contact.neon_id}}}`): must land in the URL verbatim; a string replacement that interprets `$` or braces would corrupt it. (Task 1)
2. **A link that already has a query string** (hand-added UTMs, or the output of `{{library_url}}` / the designed button): left byte-for-byte unchanged, including when `replaceIssueLinks` runs twice. (Task 1)
3. **Look-alike addresses**: `/newsletter/slug/extra`, `/newsletters/x`, another host ending in the same name (`notlivecorrectly.com`), `mailto:` share links whose body contains an issue URL: all left alone. (Task 1)
4. **Attribute variety**: `href` not the first attribute, other attributes preserved (`style`, `target`), the same issue linked twice in one body, `http://` and non-`www` host. (Task 1)
5. **Renamed slug**: an email link to an old slug still arrives with `s` and all three UTMs after the redirect. (Task 3)

---

### Task 1: Recognize and rewrite issue links

**Files:**
- Create: `lib/newsletter/issue-link.ts`
- Modify: `lib/newsletter/library-block.ts` (export `libraryUrl`)
- Modify: `lib/newsletter/template-variables.ts:85-113` (`replaceDesignedCta` uses `issueUrl`)
- Test: `tests/newsletter-issue-link.test.ts`

**Interfaces:**
- Consumes: `PRODUCTION_URL` from `@/lib/site-url`; `libraryUrl(subscriberId, newsletterNumber, mode)` from `./library-block`.
- Produces:
  - `issueWebUrl(slug: string): string` → `${PRODUCTION_URL}/newsletter/${slug}`. Uses `PRODUCTION_URL` only (it is imported by client code).
  - `issueUrl(slug: string, subscriberId: string | undefined, newsletterNumber: number): string` → `${process.env.APP_URL ?? PRODUCTION_URL}/newsletter/${slug}?s=<id>&<UTMs>`; without an id, `?<UTMs>`.
  - `replaceIssueLinks(html: string, subscriberId: string | undefined, newsletterNumber: number, mode: 'web' | 'email'): string`

- [ ] **Step 1: Write the failing tests** in `tests/newsletter-issue-link.test.ts`

```ts
const ID = '11111111-2222-3333-4444-555555555555';
const UTM = 'utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_7';
const a = (href: string, attrs = '') => `<p><a${attrs} href="${href}">read it</a></p>`;
const email = (html: string, id: string | undefined = ID) => replaceIssueLinks(html, id, 7, 'email');
```

Assertions (one `it` each):
- `email(a(`${PRODUCTION_URL}/newsletter/giving-thanks`))` → `a(`${PRODUCTION_URL}/newsletter/giving-thanks?s=${ID}&${UTM}`)`
- no subscriber id → `...giving-thanks?${UTM}`
- placeholder id `'{{{contact.neon_id}}}'` appears verbatim after `?s=`
- `#section` anchor → `...giving-thanks?s=${ID}&${UTM}#section`
- trailing slash `.../giving-thanks/` → same result as without it
- `https://livecorrectly.com/...` (no `www`) and `http://www...` are rewritten, to the `PRODUCTION_URL` origin
- `a(url, ' style="color:red" target="_blank"')` keeps both attributes and their order
- two links to the same issue in one body are both rewritten
- web mode returns the input unchanged
- left unchanged: a URL that already has `?utm_source=x`; `.../newsletter/slug/extra`; `.../newsletters/x`; `https://notlivecorrectly.com/newsletter/x`; `https://example.com/newsletter/x`; a `mailto:?body=` href whose encoded body contains an issue URL; a `/see-your-design/...` URL
- idempotent: `email(email(x)) === email(x)`
- index: `email(a(`${PRODUCTION_URL}/newsletter`))` → `a(`${PRODUCTION_URL}/newsletter?s=${ID}&${UTM}`)`
- `issueUrl('giving-thanks', ID, 7)` and `issueWebUrl('giving-thanks')` return the exact strings above
- `replaceDesignedCta('<p>{{designed:See it#top}}</p>', 'giving-thanks', ID, 7)` contains `href="${issueUrl('giving-thanks', ID, 7)}#top"`

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm test:run tests/newsletter-issue-link.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement `issue-link.ts`**

Match `<a ...href="...">` open tags only and replace just the `href` value, using a replacer function (never a replacement string). Accepted hosts: the hostnames of `PRODUCTION_URL` and `APP_URL`, each with and without a leading `www.`, `http` or `https`, compared case-insensitively. Path must be exactly `/newsletter` or `/newsletter/<slug>` where slug is `[a-z0-9-]+`, optional trailing `/`, optional `#fragment`, and no `?`. For the index path return `libraryUrl(subscriberId, newsletterNumber, 'email')` plus any fragment. In web mode return `html` untouched.

- [ ] **Step 4: Export `libraryUrl` and refactor `replaceDesignedCta`** to build `baseUrl` with `issueUrl(slug, subscriberId, newsletterNumber)`.

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm test:run` — Expected: all green.

- [ ] **Step 6: Checkpoint.** Proposed message: `feat: Recognize links to other newsletter issues and add subscriber and email tracking`

---

### Task 2: Run it on every send and in the preview

**Files:**
- Modify: `lib/newsletter/email-loader.ts:47-70` (`resolveSubscriberLinks`)
- Modify: `lib/newsletter/resolve.ts:836-905` (`resolveNewsletterHtml`)
- Modify: `lib/newsletter/CLAUDE.md`
- Test: `tests/newsletter-issue-link.test.ts`

**Interfaces:**
- Consumes: `replaceIssueLinks` from Task 1.

- [ ] **Step 1: Write the failing tests**

- `resolveSubscriberLinks(a(issue), { subscriberId: ID, slug: 'this-one', newsletterNumber: 7 })` contains `giving-thanks?s=${ID}&${UTM}`
- same body with `{{library_url}}` and `<p>{{designed:Go}}</p>` alongside: each of the three links carries `s=${ID}` exactly once
- `await resolveNewsletterHtml(a(issue), { subscriberId: ID, newsletterNumber: 7, mode: 'email' })` is rewritten
- same call with `mode: 'web'` leaves the link as typed

- [ ] **Step 2: Run to verify it fails** — `pnpm test:run tests/newsletter-issue-link.test.ts`, the four new tests FAIL.

- [ ] **Step 3: Call `replaceIssueLinks`** in both functions, directly after `resolveRelativeLinks`. In `resolveNewsletterHtml` pass `options.mode ?? 'email'`. Update both doc comments to list issue links.

- [ ] **Step 4: Add a bullet to `lib/newsletter/CLAUDE.md`** after "Library link":

> **Issue link**: an ordinary link to another issue's web page (`/newsletter/<slug>` on the site's own host, no query string) is upgraded in email to carry `?s=<id>` and the email UTMs (`replaceIssueLinks()`, `lib/newsletter/issue-link.ts`); a link that already has a query string is sent as written, and web-mode links are untouched. `issueUrl()` is the single builder for an issue's email address (also used by the designed button). The editor's link boxes offer a "Link to an issue" picker that fills in the plain URL.

- [ ] **Step 5: Run `pnpm test:run`** — all green.

- [ ] **Step 6: Checkpoint.** Proposed message: `feat: Issue links in newsletters carry the subscriber and email tracking on every send`

---

### Task 3: Renamed slugs keep the whole query string

**Files:**
- Modify: `lib/newsletter/issue-link.ts`
- Modify: `app/(public)/newsletter/[slug]/page.tsx:114-121`
- Test: `tests/newsletter-issue-link.test.ts`

**Interfaces:**
- Produces: `carryQuery(searchParams: Record<string, string | string[] | undefined>): string` → `''` when empty, otherwise `?k=v&...` with keys in the given order, values URL-encoded, array values repeated, `undefined` skipped.

- [ ] **Step 1: Write the failing tests**

- `carryQuery({})` → `''`
- `carryQuery({ s: ID, utm_source: 'livecorrectly', utm_medium: 'email', utm_campaign: 'newsletter_7' })` → `?s=${ID}&${UTM}`
- `carryQuery({ a: ['1', '2'], b: undefined })` → `?a=1&a=2`
- `carryQuery({ q: 'a b&c' })` → `?q=a+b%26c`

- [ ] **Step 2: Run to verify it fails.**

- [ ] **Step 3: Implement `carryQuery`** with `URLSearchParams`, and use it in the page: `permanentRedirect(`/newsletter/${redirectSlug}${carryQuery(resolvedSearchParams)}`)`. An invalid `s` is now carried through too; the destination page already ignores it via `isSubscriberId`.

- [ ] **Step 4: Run `pnpm test:run`** — all green.

- [ ] **Step 5: Checkpoint.** Proposed message: `fix: A renamed newsletter issue keeps email tracking when its old address redirects`

---

### Task 4: "Link to an issue" picker in the editor

**Files:**
- Modify: `app/api/admin/newsletters/issues/route.ts`
- Create: `app/admin/newsletters/[id]/[number]/issue-list.ts`
- Modify: `app/admin/newsletters/[id]/[number]/conditional-node.tsx:78-111` (use the shared fetch)
- Modify: `app/admin/newsletters/[id]/[number]/link-bubble.tsx`
- Modify: `app/admin/newsletters/[id]/[number]/page.tsx` (pass the issue number to `LinkBubble` and `TextBubbleMenu`)
- Modify: `app/admin/newsletters/[id]/[number]/editor.module.css`
- Test: `tests/newsletter-issue-picker.test.ts`

**Interfaces:**
- Consumes: `issueWebUrl(slug)` from Task 1.
- Produces, in `issue-list.ts`:
  - `interface EditorIssue { number: number; subject: string; oneOff: boolean; slug: string | null }`
  - `fetchNewsletterIssues(): Promise<EditorIssue[]>`: the cached, on-demand fetch moved out of `conditional-node.tsx` unchanged in behavior
  - `issueLinkOptions(issues: EditorIssue[], currentNumber: number): { label: string; url: string }[]`

- [ ] **Step 1: Write the failing tests**

`issueLinkOptions`, given issues 5 (`slug: 'five'`, subject `Five`), 6 (`slug: null`), 7 (`slug: 'seven'`, the current issue) and one-off 10001 (`slug: 'extra'`, subject `Extra`), with `currentNumber = 7`:

```ts
expect(issueLinkOptions(issues, 7)).toEqual([
  { label: '5 · Five', url: issueWebUrl('five') },
  { label: 'Extra', url: issueWebUrl('extra') },
]);
```

Route: mock `@/lib/admin-auth` and `@/lib/newsletter/loader`; `GET` returns each issue with its `slug` (`null` when absent); welcome-series numbers stay excluded; a missing `Authorization` header still returns 401.

Round trip: `replaceIssueLinks(`<a href="${issueLinkOptions(issues, 7)[0].url}">x</a>`, ID, 7, 'email')` contains `five?s=${ID}`.

- [ ] **Step 2: Run to verify it fails** — `pnpm test:run tests/newsletter-issue-picker.test.ts`.

- [ ] **Step 3: Add `slug: raw.slug` to the route's response** and update its doc comment (it now serves the link picker too).

- [ ] **Step 4: Create `issue-list.ts`**; `conditional-node.tsx` imports `fetchNewsletterIssues` from it and its local copy is deleted. One-offs are labelled by subject alone because their numbers are internal; decide by `oneOff`, never the number range.

- [ ] **Step 5: Add the picker to both link boxes** in `link-bubble.tsx`

A `<select>` in its own row under the "Relative to chart page" row, first option `Link to an issue` (empty value), then `issueLinkOptions(...)`. Issues load the first time the box opens. `LinkBubble` and `TextBubbleMenu` each take a `currentNumber: number` prop.

- In `LinkFormWithRelative`: choosing an option sets `inputValue` to its url and `isRelative` to false; the author still presses Apply.
- In `TextBubbleMenu`: `BubbleMenu.LinkSelector` owns its input, so choosing an option applies the link directly with `editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()` and sets `isRelative` false. Read the `LinkSelector` source in `node_modules/@react-email/editor` first to confirm how to close it after applying; do not guess its props.
- Reset the select to the empty option after each choice.

Style the row with new classes beside `.relativeLinkRow` in `editor.module.css`, same font size and spacing, using tokens from `app/globals.css`.

- [ ] **Step 6: Run `pnpm test:run`, then `pnpm build`, then `pnpm lint`** — all pass, no warnings.

- [ ] **Step 7: Verify in the running app.** `pnpm dev`, open an issue in `/admin`, select words, open the link box, choose an issue, apply. The link's address is the plain issue URL; in the preview pane the same link carries `?s=` and the three UTMs. Repeat by editing an existing link.

- [ ] **Step 8: Checkpoint.** Proposed message: `feat: Pick a newsletter issue to link to from the editor's link box`
