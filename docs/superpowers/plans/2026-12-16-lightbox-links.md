# Lightbox Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Words in an issue's body or P.S. can link to an uploaded image; on the web issue page the link opens the image in a lightbox, in email it opens the image.

**Architecture:** A link counts as an image link when its address is an upload (`<own host>/i/...`). The issue page wraps its article in a client component with one delegated click listener that opens a lightbox for those links. The editor's two link pop-ups and each P.S. box get an upload button that sets the link to the uploaded image's address.

**Tech Stack:** Next.js App Router, TipTap / `@react-email/editor`, Vitest + happy-dom, GA4 `track()`.

**Spec:** `docs/superpowers/specs/2026-12-16-lightbox-links-design.md`

## Global Constraints

- Branch `feat/lightbox-links` from `main`. Never stage Shawn's unrelated work: `lib/offers.ts`, `tests/offers.test.ts`, `app/(public)/thank-you/`, `public/soulpreneurs/`, `tests/soulpreneur-speaker.test.tsx`.
- No commits until Shawn says so (project CLAUDE.md).
- No new stored fields; the send path and email output are unchanged.
- Own hosts come from the existing logic in `lib/newsletter/issue-link.ts` (production + `APP_URL`, `www.` optional) — don't re-derive them.
- Uploads go through the existing path: `shrinkImage()` + `POST /api/admin/upload-image`, errors via `uploadErrorMessage()`.
- Admin labels exactly: button "Upload image"; P.S. message "Select the words to link first."
- Design tokens only (`app/globals.css`).
- Done = `pnpm test:run`, `npx tsc --noEmit`, `pnpm build`, `pnpm lint` all clean, plus a browser check.

## Review Focus

1. **Local/preview hosts** — uploads made locally carry the `APP_URL` host; the client can't read `APP_URL`, so hosts must be passed from the server. → Task 2 test passes `imageHosts` explicitly.
2. **Modified clicks** — cmd/ctrl/shift/middle click must keep opening the image normally. → Task 2 test.
3. **Sample-value view** — the non-personalized issue body (`SampleValueTooltip`) must also open the lightbox. → Task 2 wraps the whole article, browser check.
4. **P.S. with no selection** — must not upload. → Task 4 `wrapSelectionInLink` returns null; button shows the message.
5. **Email link rewriting** — `/i/` links must pass through untouched. → Task 1 pin test.

---

### Task 1: What counts as an image link

**Files:** Modify `lib/newsletter/issue-link.ts`; Create `lib/newsletter/image-link.ts`; Test `tests/image-link.test.ts`, extend `tests/newsletter-issue-link.test.ts`.

**Interfaces — Produces:**
- `export function ownHosts(): Set<string>` (was private in `issue-link.ts`, unchanged behavior).
- `export function isUploadedImageUrl(href: string, hosts: ReadonlySet<string>): boolean` in `image-link.ts` — true for an absolute http(s) URL whose host (lower-cased, `www.` stripped) is in `hosts` and whose path starts with `/i/`.

- [ ] **Step 1: Failing tests** — `isUploadedImageUrl`: true for `https://www.livecorrectly.com/i/newsletter-images/a.jpg`, `http://LIVECORRECTLY.com/i/x.png`, a host added to the set (`localhost:3000`); false for `/i/x.png` (relative), `https://example.com/i/x.png`, `https://www.livecorrectly.com/newsletter/x`, `https://www.livecorrectly.com/image/x`, `mailto:a@b.c`, `''`. Issue-link test: add `['is an uploaded image', `${PRODUCTION_URL}/i/newsletter-images/a.jpg`]` to the "leaves a link alone" table (a pin: expected to pass already).
- [ ] **Step 2:** run → `isUploadedImageUrl` tests FAIL (missing module).
- [ ] **Step 3:** Implement; export `ownHosts`.
- [ ] **Step 4:** `pnpm test:run` → PASS.

---

### Task 2: Lightbox on the issue page

**Files:** Create `app/(public)/newsletter/[slug]/LightboxLinks.tsx`, `app/(public)/newsletter/[slug]/lightbox.module.css`; Modify `app/(public)/newsletter/[slug]/page.tsx`, `CLAUDE.md` (Analytics: `lightbox_open`; Email pipeline: one bullet). Test `tests/lightbox-links.test.tsx` (`// @vitest-environment happy-dom`, mock `@/lib/analytics`).

**Interfaces:**
- Consumes: `isUploadedImageUrl`, `ownHosts` (Task 1).
- Produces: `LightboxLinks({ children, imageHosts: string[], slug: string, issue: number })` — client component.

- [ ] **Step 1: Failing tests** (render with `createRoot` + `act`, children = `<p>See <a href="https://www.livecorrectly.com/i/a.jpg">the chart</a> or <a href="https://example.com/x">this</a></p>`, `imageHosts=['livecorrectly.com']`):
  - click image link → default prevented; a `role="dialog"` with `aria-modal="true"` appears containing `<img src=…/i/a.jpg alt="the chart">`; `track` called with `('lightbox_open', { slug, issue })`; focus is on the close button (accessible name "Close").
  - Escape → dialog gone, focus back on the link. Backdrop click → gone. Close button → gone. Click on the image itself → stays open.
  - cmd-click (`metaKey`), ctrl-click, shift-click, middle button (`button: 1`) on the image link → no dialog, default not prevented.
  - click the other link → no dialog, no `track`.
  - with `imageHosts=['localhost:3000']`, a link to `http://localhost:3000/i/b.png` opens.
- [ ] **Step 2:** run → FAIL (missing component).
- [ ] **Step 3:** Implement. Delegated `onClickCapture` on a wrapping `div`, `closest('a')`, check `isUploadedImageUrl(href, new Set(imageHosts))`. Dialog rendered in place (fixed overlay): backdrop `rgba` of `--ink`, image `max-width: 90vw; max-height: 90vh`, close button top-right. Escape via a `keydown` listener while open.
- [ ] **Step 4:** Issue page: wrap the `<article>` contents in `<LightboxLinks imageHosts={[...ownHosts()]} slug={issue.slug} issue={issue.number}>`.
- [ ] **Step 5:** `pnpm test:run` → PASS; update CLAUDE.md.

---

### Task 3: "Upload image" in the editor's link pop-ups

**Files:** Create `app/admin/newsletters/[id]/[number]/upload-image-client.ts`, `app/admin/newsletters/[id]/[number]/image-link-upload.tsx`; Modify `.../page.tsx` (use the shared upload), `.../link-bubble.tsx`.

**Interfaces — Produces:**
- `export async function uploadNewsletterImage(file: File): Promise<string>` — the body of today's `handleUploadImage` (auth via `getAdminPassword()`, `shrinkImage`, POST, `toast.error(uploadErrorMessage(res))` + throw on failure), returning the URL. `handleUploadImage` becomes `async (file) => ({ url: await uploadNewsletterImage(file) })`.
- `ImageLinkUpload({ onUploaded: (url: string) => void })` — an "Upload image" button with a hidden `accept="image/*"` file input; shows "Uploading…" while busy; calls `onUploaded` on success.

- [ ] **Step 1:** Extract `uploadNewsletterImage`; `pnpm test:run` + `npx tsc --noEmit` stay green (refactor, no behavior change).
- [ ] **Step 2:** Add `ImageLinkUpload` to both pop-ups next to `IssueLinkPicker`: in `TextBubbleMenu`, `onUploaded={(url) => { applyLinkToSelection(ed, url, false); ed.commands.focus(); setIsRelative(false); setLinkOpen(false); }}` (same as `handleIssuePick`); in `LinkFormWithRelative`, the same as its issue pick (`applyLinkToSelection(editor, url, false)`; `setIsEditing(false)`).
- [ ] **Step 3:** tsc, lint, tests green. Behavior verified in the browser at the end (editor UI has no unit harness).

---

### Task 4: Image button for each P.S.

**Files:** Create `lib/newsletter/postscript-link.ts`; Modify `app/admin/newsletters/[id]/[number]/page.tsx` (P.S. rows), `.../editor.module.css`. Test `tests/postscript-link.test.ts`.

**Interfaces:**
- Consumes: `uploadNewsletterImage`, `ImageLinkUpload` pattern (Task 3).
- Produces: `export function wrapSelectionInLink(value: string, start: number, end: number, href: string): string | null` — null when `start === end`; otherwise `value` with `value.slice(start, end)` wrapped in `<a href="${href}">…</a>` (`"` in href escaped as `&quot;`).

- [ ] **Step 1: Failing tests:** `('See the chart.', 4, 13, 'https://x/i/a.jpg')` → `'See <a href="https://x/i/a.jpg">the chart</a>.'`; empty selection → null; href with `"` is escaped; whole-string selection works.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** P.S. row: keep a ref per input; an image button (lucide `ImagePlus`, title "Link selected words to an image") reads `selectionStart/End`; if `wrapSelectionInLink` would be null, show "Select the words to link first." under the row and don't open the picker; otherwise pick a file, `uploadNewsletterImage`, then `handlePostscriptChange(i, wrapped)`.
- [ ] **Step 6:** tsc, lint, tests, build.

---

### Final check (browser, `pnpm dev`)
- Editor: select body text → link pop-up → Upload image → link set to `/i/…`; edit an existing link → Upload image works; P.S.: no selection → message; selection → linked.
- Save, open the web issue (personalized and sample view): click → lightbox; Escape/backdrop/close; cmd-click opens the image normally.
- Admin preview of the email shows the link pointing at the image.
