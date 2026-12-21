# Editor Field Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Group the editor's field lists and let the next letter after `{{` / `{%` search them.

**Architecture:** Pure grouping and ranking in `lib/newsletter/field-groups.ts`; one React `FieldPicker` component used by `VariableEditForm` and `ChartConditionSelectors`; `{%` asks the new branch to focus its picker through editor storage.

**Tech Stack:** React 19, TipTap, Vitest + happy-dom.

**Spec:** docs/superpowers/specs/2026-12-20-editor-field-picker-design.md

## Global Constraints
- Never commit until Shawn says so. Leave unrelated uncommitted files alone.
- Saved variables and conditions must not change.
- Group order: Person; Type and decisions; Qualities; Shadows; Channels and Throat; Timing; Attract clients.
- Admin UI only; match the editor's existing inline styles.

## Review Focus
1. An existing issue opened in the editor: every if-then still shows its field, and nothing is rewritten on load.
2. A condition whose field isn't in the list (hand-written): the picker shows its key and doesn't throw.
3. Keys typed into the search never reach ProseMirror (no text typed into the issue, no undo step).
4. Esc on a variable that already has a field only closes; it never deletes it.
5. A field added to `EMAIL_FIELDS` later without a group fails a test.

---

### Task 1: Groups and ranking
**Files:** Create `lib/newsletter/field-groups.ts`, `tests/field-groups.test.ts`.
**Produces:** `FIELD_GROUPS: readonly { label: string; keys: readonly string[] }[]`; `groupFields<T extends { key: string; label: string }>(fields: T[]): { label: string; fields: T[] }[]` (groups in order, empty groups dropped, fields in the group's key order); `rankFields<T>(fields: T[], query: string): T[]` (case-insensitive on label; prefix matches by label length then list order, then word-start matches, then contains matches; empty query → []).
- [ ] Tests: every `EMAIL_FIELDS` key, `shadows`, `qualities` and every `LIST_FIELDS` key is in exactly one group, and every group key exists in one of those; `rankFields(EMAIL_FIELDS, 't')[0].key === 'type'`; `'to'` → `top_shadow`; `'shadow'` → prefix none, so word-start matches (`top_shadow`, …) and no field without "shadow"; `'TY'` → `type`; `''` → `[]`; `groupFields` keeps group order.
- [ ] RED, implement, GREEN.

### Task 2: FieldPicker component
**Files:** Create `app/admin/newsletters/[id]/[number]/field-picker.tsx`, `tests/field-picker.test.tsx`.
**Produces:** `FieldPicker({ fields, value, onPick, autoFocus?, onCancel?, placeholder?, style? })`, `fields: { key; label }[]`. Closed: a button with the current field's label (or its key if unknown, or the placeholder). Open: search input + list (grouped when the query is empty, ranked when not). Keyboard: ↑/↓, Enter/Tab pick, Esc → `onCancel` (or just close). All key and mouse events stop propagation.
- [ ] Tests (happy-dom): autoFocus opens with the input focused; typing `t` highlights Type and Enter calls `onPick('type')`; ↓ then Enter picks the second ranked; Tab picks; Esc calls `onCancel`; empty query shows group headings; clicking a field picks it; unknown `value` shows the key; keydown events don't bubble.
- [ ] RED, implement, GREEN.

### Task 3: Wire into the editor
**Files:** Modify `variable-node.tsx` (picker replaces the property select; `autoFocus` when `variableId` is empty; keyboard pick → set the attribute, put the cursor after the node and focus the editor; Esc on an empty variable deletes it), `conditional-node.tsx` (picker replaces the field select; autofocus when the branch consumes a "focus the new condition" flag), `page.tsx` (the `{%` rule sets the flag in editor storage).
- [ ] Test: `tests/field-picker-wiring.test.tsx`: `ChartConditionSelectors` with a picked field calls `onUpdate` with the same field/op/value logic as before (value reset to the first value, op kept when allowed); with a hand-written unknown field it renders the key.
- [ ] Full suite, `npx tsc --noEmit`, `pnpm lint`; browser check of `{{t` + Enter, `{%` + typing, and an existing issue's if-thens.
