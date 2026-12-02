# Newsletter issue links — design

Date: 2026-12-02 · Size: small change

## Intent

A link from one newsletter issue to another currently goes out exactly as typed. The click reaches GA4 with no email attribution, and the reader sees the linked issue unpersonalized unless their browser already remembers them. Issue links should carry what the built-in links (`{{library_url}}`, the "designed" button, chart links) already carry.

## Goals

- In email, a link to another issue arrives as `/newsletter/<slug>?s=<subscriber>&utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_<sending issue number>`.
- Plain issue links already in existing issues start tracking on every future send, with no re-editing.
- The editor makes it easy to link to an issue without knowing its slug.

## Non-goals

- No new GA4 events (`newsletter_view` already fires on arrival).
- No change to how links look or behave on the web version.
- No tracking added to other internal links (`/work-with-me`, the home page, and so on).
- No new template variable or link syntax.

## Approaches

- **A. Automatic (chosen by Shawn).** Any link whose address is an issue's web page is upgraded at send time. The editor gets a picker that inserts that ordinary URL. Existing links are fixed for free; the address stays readable in the editor. Cost: an issue link can't be sent untracked on purpose.
- **B. Explicit variable** (`{{issue_url:<slug>}}`). Opt-in only, but every existing link would need redoing and the address is unreadable in the editor.

## Design

### Recognizing an issue link

New `lib/newsletter/issue-link.ts` with `replaceIssueLinks(html, subscriberId, newsletterNumber, mode)`.

It rewrites the `href` of an `<a>` when the address is:

- on the site's own host: `PRODUCTION_URL` or `APP_URL`, with or without `www` (read from `lib/site-url`, not copied);
- path `/newsletter/<slug>`, optional trailing slash, optional `#anchor`;
- **no query string.** A link that already has one is left exactly as written.

Result in email mode: `<appUrl>/newsletter/<slug>?s=<subscriberId>&<email UTMs>#anchor`. With no subscriber id, UTMs only (same rule as `libraryUrl()`). `subscriberId` may be a Resend placeholder, as elsewhere.

In web mode the link is left untouched.

The slug is not checked against the database: the function stays synchronous like its siblings, and renamed slugs are handled by the redirect below.

### One URL builder

`replaceDesignedCta()` already builds this same address by hand. Both it and `replaceIssueLinks()` use one shared `issueUrl(slug, subscriberId, newsletterNumber)` so the format has a single source.

### Where it runs

- `resolveSubscriberLinks()` in `lib/newsletter/email-loader.ts` — every send path.
- `resolveNewsletterHtml()` in `lib/newsletter/resolve.ts` — editor preview and the web reader.

Postscripts are plain text and are not touched.

### Renamed slugs

`app/(public)/newsletter/[slug]/page.tsx` redirects an old slug to the new one but keeps only `?s=`. It will keep the whole query string, so UTMs survive when an issue is renamed after a link to it was written.

### Editor

Both link boxes (new link on selected text, and editing an existing link) get a "Link to an issue" dropdown under the "Relative to chart page" checkbox. Choosing an issue links the selection (or changes the link being edited) to that issue's web URL at once and closes the box. It is applied immediately because the edit box shows Remove where Apply would be, so a filled-in address had no button to confirm it.

- The list comes from `GET /api/admin/newsletters/issues`, which gains a `slug` field. Only issues with a slug are listed; the issue being edited is left out.
- Loaded on demand the first time a link box opens.
- Choosing an issue clears "Relative to chart page" on the link. Every link box writes through one helper (`applyLinkToSelection()`), so the flag can never be left on a link that holds an absolute address.

Builder's call: the picker is in the link box, not a slash command. A slash command can't show a list without a custom node, and "select words, link them" is how issue links get written.

### Docs and tests

- New bullet in `lib/newsletter/CLAUDE.md`.
- `tests/newsletter-issue-link.test.ts`: email vs web mode, with and without subscriber id, placeholder id, anchor, trailing slash, `www`/non-`www`, existing query string left alone, other-site and non-issue links left alone, `mailto:` share link left alone. Existing designed-CTA tests must stay green after the builder refactor. A test for the issues route's `slug` field.

## Left to the builder

- Exact dropdown markup and styling, matching the existing checkbox row in `editor.module.css`.
- Whether the newsletter index (`/newsletter` with no slug) is upgraded the same way via `libraryUrl()`. Default: yes, it is the same loss.
