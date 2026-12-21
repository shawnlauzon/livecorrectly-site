# Editor field picker: groups and type-to-pick (short design)

Approved by Shawn on December 20, 2026 ("design looks right").

## Why
After the attract-clients fields, the editor's two field lists (the variable's
"property" dropdown, and the if-then field dropdown) hold about 45 and 55
entries in no order. Finding one is slow, and after `{{` the next letter goes
into the text instead of choosing a field.

## What
1. **Groups**, defined once (`lib/newsletter/field-groups.ts`) and used by both
   pickers, in this order: Person; Type and decisions; Qualities; Shadows;
   Channels and Throat; Timing; Attract clients. Within a group, fields keep
   the group's listed order. A test fails when a field has no group.
2. **Type to pick.** Both pickers become one shared component
   (`FieldPicker`): a search line over the grouped list.
   - After `{{` the new variable's picker opens with the search line focused,
     so `{{t` types "t" there. After `{%` the new if-then's field picker does
     the same.
   - Ranking: labels that start with the typed text first, shortest label
     first (so `t` → Type, `to` → Top Shadow), then labels with a word that
     starts with it, then labels that contain it anywhere.
   - ↑/↓ move, Enter or Tab picks the highlighted field, Esc closes. For a
     variable that has no field yet, Esc removes it. After a variable is
     picked by keyboard, the cursor goes back to the text after it.
   - Clicking still works: with nothing typed, the whole grouped list shows.

## Not changing
What is saved: variables and conditions are stored exactly as before. The
operator and value dropdowns of an if-then stay as they are.

## Approaches
- **Native `<select>` with `<optgroup>` + type-ahead (rejected):** gives
  groups for free, but a native select only jumps by first letter in list
  order, and can't be focused from `{{` without opening it.
- **Shared search-and-list component (chosen):** one component, ranking under
  test, both pickers behave the same.
