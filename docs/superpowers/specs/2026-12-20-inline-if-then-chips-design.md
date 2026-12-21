# Inline if-then chips in the newsletter editor (short design)

Approved by Shawn on December 20, 2026 ("ok").

## Why
If-then boxes hold whole blocks only. A sentence whose halves change (the
attract-clients opening) is written as `{% if %}` text inside the paragraph,
which the reader's page renders correctly but the editor shows as raw Liquid.

## What
- `{% if %}`, `{% elsif %}`, `{% else %}`, `{% endif %}` inside a paragraph
  become inline chips (an inline atom node, `inlineCondition`), coloured like
  the if-then boxes' branch headers: `IF Quality Word = Trusted`, `ELSE IF …`,
  `ELSE`, `END`. The text between chips is ordinary text.
- Clicking an IF / ELSE IF chip opens the if-then pickers (field with
  type-to-search, operator, value). A condition the pickers can't show (e.g.
  `career_type == "Classic Builder" or …`) is shown and edited as raw text.
- Existing `{% %}` text converts to chips when the editor loads an issue and
  when pasting. A paragraph holding only a tag still becomes an if-then box
  (paste), as before.
- Saved HTML is the same `{% … %}` text as before, so nothing the reader sees
  changes. Copy puts the tags back as text.
- `{%` typed in a paragraph that already has text inserts an IF chip and an
  END chip; the IF chip's field search opens, and picking by keyboard puts the
  cursor between them. On an empty paragraph `{%` still inserts an if-then box.

## Not doing
No check that IF/END chips balance; no "Just for you" box for inline ones.

## Approaches
- Inline content node holding the branches (rejected): ProseMirror inline
  nodes with content are fragile to edit and select.
- Tag chips with plain text between them (chosen): each tag is an atom like a
  variable chip, so editing, copy and serialization stay simple and exact.
