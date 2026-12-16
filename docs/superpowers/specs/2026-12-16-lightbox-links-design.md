# Lightbox links in newsletter issues — design

## Why
Shawn wants to link a few words in an issue to an image he uploads, so readers can see
it without it sitting in the body. On the web the image opens in a lightbox over the
issue; it has to work in the body and in the P.S.

## Goals
- Select text → link it to an uploaded image, in the body and in any P.S.
- On the web issue page, clicking such a link opens the image in a lightbox.
- In email (no JavaScript), clicking it opens the image itself in the browser.
- Works the same for series issues and one-offs.

## Non-goals / anti-goals
- No per-link "lightbox" flag, no new stored fields, no change to the send path.
- No rich-text editor for the P.S. (it stays a text box holding inline HTML).
- No galleries, captions or zoom.

## Approaches considered
- **A. Any link to an uploaded image opens a lightbox on the web (chosen).** The link's
  address is the image's own URL, so email needs nothing; the web page recognizes links
  to uploaded images and opens them in a lightbox.
- B. Explicit lightbox flag on each link — more explicit, but a new link attribute that
  must survive the editor, saving and every render path, for a choice that's almost never
  made differently.
- C. Rich-text P.S. editor — nicer P.S. editing overall, much bigger than this needs.

Chosen: A (Shawn), for the least new machinery and the same behavior in body, P.S. and email.

## Design

### What counts as an image link
A link whose address is on the site's own host (production or `APP_URL`, with or without
`www.`) and whose path starts with `/i/` — the address `/api/admin/upload-image` returns
for every upload. One shared predicate, `isUploadedImageUrl(href)`, decides this
everywhere (reuse the existing own-host logic in `lib/newsletter/issue-link.ts`).

### Authoring
- **Body:** the editor's link pop-up gets an **Upload image** button. It uploads through
  the existing path (`shrinkImage()` + `/api/admin/upload-image`) and sets the selected
  text's link to the returned address, exactly as if it had been typed.
- **P.S.:** each P.S. box gets an image button. With words selected in that box, it
  uploads the same way and wraps the selection in `<a href="…">…</a>`. With nothing
  selected it shows "Select the words to link first." and uploads nothing.
- Upload errors use the existing `uploadErrorMessage()`.

### Web (issue page)
- A small client wrapper around the article catches clicks on image links in the body and
  the P.S. (one delegated listener, since both are injected HTML) and opens the lightbox
  instead of navigating. Modified clicks (cmd/ctrl/shift, middle button) keep the browser's
  normal behavior.
- Lightbox: dimmed backdrop, the image fitted to the viewport, a close button. Closes on
  backdrop click, the close button, or Escape; focus moves to the close button and returns
  to the link afterwards; `role="dialog"`, `aria-modal`, image `alt` = the link's text.
  Colors from design tokens.
- GA4: `lightbox_open` with `{ slug, issue }` when it opens.
- Also on the sample-value (non-personalized) view of an issue.

### Email
Nothing changes: the link points at the image, so it opens in the browser. Link rewriting
for issues/library leaves `/i/` links alone (already true; pin with a test).

## Left to the builder
- Exact placement and icon of the two buttons (match the editor's existing controls).
- Lightbox styling details within the design tokens.
- Where the shared predicate lives.
