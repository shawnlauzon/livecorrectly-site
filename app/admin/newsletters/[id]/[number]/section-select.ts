import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, NodeSelection, TextSelection, type Command } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/**
 * Selecting a section (an if-then box, a "Just for you" box, a One paragraph
 * block) by clicking its border or just outside it, and adding a line beside
 * a selected section: Enter adds an empty line after it, Shift+Enter before
 * it. Without this a line between two boxes can't be added at all. Backspace
 * in an empty line after a section deletes just the line.
 *
 * Each section's node view marks its visible box with `data-section-box`.
 */

export const SECTION_NODES = ['conditionalBlock', 'justForYou', 'oneParagraph'];

/** How far outside a box's edge (px) a click still selects it */
export const SECTION_EDGE_OUTSIDE = 10;
/** How far inside a box's edge (px) a click selects it rather than placing the cursor */
export const SECTION_EDGE_INSIDE = 6;

type Rect = { left: number; top: number; right: number; bottom: number };

/** Distance from a point to a box's edge, or null when it's outside the edge band. */
function edgeDistance(r: Rect, x: number, y: number): number | null {
  const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  if (inside) {
    const d = Math.min(x - r.left, r.right - x, y - r.top, r.bottom - y);
    return d <= SECTION_EDGE_INSIDE ? d : null;
  }
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  const d = Math.hypot(dx, dy);
  return d <= SECTION_EDGE_OUTSIDE ? d : null;
}

/**
 * Which box a point selects: the one whose edge is nearest, within the band.
 * Boxes are in document order (an outer box before the boxes inside it), so
 * on a tie the inner box wins.
 */
export function pickSectionAtPoint(boxes: Rect[], x: number, y: number): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  boxes.forEach((r, i) => {
    const d = edgeDistance(r, x, y);
    if (d !== null && d <= bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

/** Enter / Shift+Enter on a selected section: an empty line after / before it, cursor in it. */
export function insertLineBesideSection(side: 'before' | 'after'): Command {
  return (state, dispatch) => {
    const sel = state.selection;
    if (!(sel instanceof NodeSelection) || !SECTION_NODES.includes(sel.node.type.name)) return false;
    if (dispatch) {
      const at = side === 'after' ? sel.to : sel.from;
      const tr = state.tr.insert(at, state.schema.nodes.paragraph.create());
      tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView();
      dispatch(tr);
    }
    return true;
  };
}

/**
 * Backspace in an empty line right after a section deletes the line, the
 * cursor going to the end of the section. Otherwise ProseMirror joins the
 * line into the section: an if-then box gains an empty branch, a box an
 * empty paragraph.
 */
export const deleteEmptyLineAfterSection: Command = (state, dispatch) => {
  const { selection } = state;
  if (!(selection instanceof TextSelection) || !selection.empty) return false;
  const { $from } = selection;
  if ($from.parent.type.name !== 'paragraph' || $from.parent.content.size > 0) return false;
  const lineStart = $from.before();
  const before = state.doc.resolve(lineStart).nodeBefore;
  if (!before || !SECTION_NODES.includes(before.type.name)) return false;
  if (dispatch) {
    const tr = state.tr.delete(lineStart, $from.after());
    tr.setSelection(TextSelection.near(tr.doc.resolve(lineStart), -1)).scrollIntoView();
    dispatch(tr);
  }
  return true;
};

/** Every section in the document, in order, with its position and visible box. */
function sectionBoxes(view: EditorView): Array<{ pos: number; box: HTMLElement }> {
  const found: Array<{ pos: number; box: HTMLElement }> = [];
  view.state.doc.descendants((node, pos) => {
    if (!SECTION_NODES.includes(node.type.name)) return true;
    const dom = view.nodeDOM(pos);
    // The node's own box comes first in document order, before any nested box
    const box = dom instanceof HTMLElement ? dom.querySelector<HTMLElement>('[data-section-box]') : null;
    if (box) found.push({ pos, box });
    return true;
  });
  return found;
}

/** The section a mouse event is on the edge of, unless it's on a control (button, picker, field). */
function sectionAt(view: EditorView, event: MouseEvent): number | null {
  const target = event.target as Element | null;
  if (target?.closest('button, select, input, textarea, a, [role="button"], [role="combobox"]')) return null;
  const sections = sectionBoxes(view);
  const i = pickSectionAtPoint(sections.map((s) => s.box.getBoundingClientRect()), event.clientX, event.clientY);
  return i === null ? null : sections[i].pos;
}

export const SectionSelect = Extension.create({
  name: 'sectionSelect',
  // Ahead of the default Enter (split the paragraph) and the if-then keymap
  priority: 1000,

  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => insertLineBesideSection('after')(editor.state, editor.view.dispatch),
      'Shift-Enter': ({ editor }) => insertLineBesideSection('before')(editor.state, editor.view.dispatch),
      Backspace: ({ editor }) => deleteEmptyLineAfterSection(editor.state, editor.view.dispatch),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('sectionSelect'),
        props: {
          handleDOMEvents: {
            mousedown(view, event) {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
              const pos = sectionAt(view, event);
              if (pos === null) return false;
              event.preventDefault();
              view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
              view.focus();
              return true;
            },
            mousemove(view, event) {
              // A pointer on a box's edge shows it can be clicked
              view.dom.classList.toggle('section-edge-hover', sectionAt(view, event) !== null);
              return false;
            },
            mouseleave(view) {
              view.dom.classList.remove('section-edge-hover');
              return false;
            },
          },
        },
      }),
    ];
  },
});
