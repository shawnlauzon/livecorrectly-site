# Welcome emails on the web — design

## Why
Subscribers should be able to reread their welcome emails any time, and Shawn wants to
link to them (e.g. from a newsletter issue to Welcome 2, the one about living your
decision-making strategy). Today they only exist in people's inboxes.

## Goals
- Each welcome email has a permanent page, personalized to the reader's chart.
- The newsletter library (`/newsletter`) lists them in a "Start here" section above the issues.
- All three are available as soon as someone has a chart (no drip gating).
- Visitors with no known subscriber see a description of each email and a prompt to get
  their free chart, never sample values.

## Non-goals / anti-goals
- No second copy of the email wording. `emails/welcome1-3.tsx` stay the single source;
  the web page renders them. An edit to an email must show up on the web automatically.
- No accounts, no new storage, no tracking of which emails someone has read.
- No sample-chart rendering of welcome emails.
- Not indexed by search engines (they're personal).

## Approaches considered
- **A. Web mode in the templates (chosen).** Each template and `EmailLayout` take a `web`
  flag. In web mode the layout drops the email chrome (preview text, outer body,
  address/unsubscribe footer) and the templates swap email-only lines for web wording,
  side by side. The page renders the template element directly.
- B. Render the full email HTML and extract the body — fragile string surgery that breaks
  silently when the layout changes.
- C. Iframe the email — reads as an email inside the site, awkward on phones, unsubscribe
  footer would show.

Chosen: A, because it's the only one that keeps the wording in one place with the web
variants adjacent to the email lines they replace.

## Design

### URLs
- `/newsletter/welcome/1`, `/2`, `/3`. Any other step → 404.
- Subscriber is resolved exactly like issue pages: `?s=<id>` wins, else the remembered
  cookie (`getRememberedSubscriberId()`), with `RememberSubscriber` as on issue pages.
- `robots: noindex`.

### Personalized page (known subscriber with a chart)
- Same reader shell as an issue page: `SiteNav variant="back"` to the library (carrying
  `?s=` when it came from the URL), title = the email's `subject` export, "Built for
  <name>" line. No date, no share button (the content is personal).
- Body = the template rendered with `web` and the subscriber's chart
  (`parseChartRecordForEmail`), including signature and P.S. lines.
- Welcome 1's chart button links to `/see-your-design/<id>` with **no** UTMs (internal
  navigation). Welcome 3's guide offer uses the relative `guideBuyPath(id)`, omitted when
  unset, same as email.
- Unsubscribed readers still see their emails; the existing `ResubscribePrompt` shows
  below, as on issue pages.

### Locked page (no known subscriber, or subscriber without a chart)
- Title + the email's description (below) + the existing free-chart prompt
  (`/design` link and `ChartLinkRequest` "Already have one?"), as on the library page.

### Library "Start here" section
- Above the issue list, for everyone: three items, title (from each template's
  `subject`) + description, linking to `/newsletter/welcome/<n>` (with `?s=` under the
  same rule as issue links).

### Linking from newsletters
- Shawn links to `/newsletter/welcome/2` in the editor. Builder: verify the email path
  (`resolveSubscriberLinks()`) adds the reader's `?s=` and email UTMs to these links like
  it does for `/newsletter/<slug>`; extend it if not.

### Analytics
- `welcome_view` on the personalized page: `{ step, personalized: true }`.
- Locked page: `welcome_view` with `personalized: false`; the chart link reuses
  `cta_click` with `location: "welcome_locked"`.

## Proposed wording (Shawn to approve — nothing applied until then)

### Library section heading
- "Start here"

### Descriptions (library + locked page)
1. **The chart you asked for, and what it shows** — "The pattern in your chart you'll
   recognize right away, and why it isn't a flaw."
2. **The advice that was never for you** — "Why good advice so often fails you, and the
   decision-making strategy that works for your design."
3. **Are you in the flow?** — "A ten-second check that tells you whether you're working
   with your design or against it."

### Web versions of email-only lines
| Email | Email wording | Proposed web wording |
|---|---|---|
| 1 | "Over the next few days you'll begin to recognize your own patterns…" | "Over these three emails you'll begin to recognize your own patterns…" (rest unchanged) |
| 1 | "Tomorrow we start. I hope this knowledge brings you {signature}, like it has for me." | "The next one is where we start. I hope this knowledge brings you {signature}, like it has for me." ("The next one" links to `/newsletter/welcome/2`) |
| 1 | "Last thing, and I read every reply:" | "Last thing, and I read every email:" |
| 1 | "{How does this land for you?} Let me know because I'm always improving." | "{How does this land for you?} Email me and let me know, because I'm always improving." ("Email me" = mailto Shawn) |
| 2 | P.S. "… Hit reply and let me know." | "… Email me and let me know." |
| 2 | "Reply to this email and ask about it, and I'll send you the link." | "Email me and ask about it, and I'll send you the link." |
| 3 | "Short one today." | (omitted) |
| 3 | "Yesterday was a lot of information. Today I want to share something you can use immediately…" | "The last one was a lot of information. This one is something you can use immediately…" |
| 3 | P.S. "… Hit reply and let me know." | "… Email me and let me know." |

"Look back at yesterday…" in Welcome 3 is the exercise itself and stays as-is.
The mailto address comes from its existing source in the codebase (builder: find it;
don't hard-code).

## Left to the builder
- Exact styling of the template body inside the site page (keep it matching the issue
  reader; the email's inline colors are already site tokens).
- Where the shared subscriber-resolution code lives if it's factored out of the issue page.
- Tests: template web mode (each swapped line, no footer/unsubscribe), page states
  (personalized / locked / no chart / unsubscribed / bad step), library section.
