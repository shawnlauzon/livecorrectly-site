# "Are you in Austin?" page — design

Approved by Shawn 2026-12-16 ("go").

## Why
Ask existing newsletter readers whether they want Austin-specific emails without
asking everyone to fill in a form. Readers tell us with one button.

## What
- `{{local_url}}` as a link's address in the editor (like `{{library_url}}`).
  In email: `<APP_URL>/austin?s=<id>` + email UTMs. On the web: plain `/austin`
  (the page falls back to the remembered subscriber cookie).
- `/austin`: two buttons, "I'm in or near Austin" / "I'm not near Austin".
  Opening the page saves nothing (email link scanners open every link); a
  button press POSTs `/api/subscribers/[id]/austin` `{ local: boolean }`.
  - The page asks the sign-up checkbox's consent: Austin-specific emails about
    local events (not one event series), and says the email is never given
    or sold to anyone else. Yes / No → a short thanks.
  - No or unknown id → "use the link from your email"; nothing saved.
- Saves `subscribers.austin_local`; the latest own answer wins (true or false
  overrides anything earlier). The sign-up upsert still never overwrites it.
- GA4 `austin_local_answer { local }` after the save succeeds.
- No new DB column; no guest-list import (later).

## Approaches
- **Button page (chosen):** safe against link scanners.
- Save on GET: one click fewer, but scanners would record answers nobody gave.
- Signed tokens instead of `?s=<id>`: more machinery; the id is already the
  credential for every personalized page.

## Copy
Page wording is Claude's draft for Shawn's approval; reuses the sign-up line
"I live in or near Austin. Tell me about local events." where it fits.
