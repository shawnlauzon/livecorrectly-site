import { Extension, InputRule } from '@tiptap/core';
import { DEFAULT_CONDITION, requestNewConditionFocus } from './conditional-node';
import { VARIABLE_BUBBLE_KEY } from './variable-node';

// {{ → insert Variable node, {% → insert Conditional node (or, in a line that
// already has words, an inline IF … END pair with the cursor between)
export const BraceShortcuts = Extension.create({
  name: 'braceShortcuts',
  addInputRules() {
    return [
      new InputRule({
        find: /\{\{$/,
        handler: ({ chain, range }) => {
          chain()
            .deleteRange(range)
            .insertContent({ type: 'variableNode', attrs: {} })
            .setNodeSelection(range.from)
            // Its pop-up at once, not after the bubble menu's 250ms wait, so
            // the next letter goes into the field search rather than
            // replacing the selected chip
            .setMeta(VARIABLE_BUBBLE_KEY, 'show')
            .run();
        },
      }),
      new InputRule({
        find: /\{%$/,
        handler: ({ state, chain, range }) => {
          // Anything else on the line (words or chips, not the typed `{%`)?
          const $from = state.doc.resolve(range.from);
          const line = $from.parent;
          const start = $from.parentOffset;
          const end = Math.min(start + (range.to - range.from), line.content.size);
          const rest = line.textBetween(0, start, undefined, 'x') + line.textBetween(end, line.content.size, undefined, 'x');
          if (rest.replace(/^%/, '').trim() !== '') {
            // In a sentence: IF and END chips, the IF selected so its pop-up opens
            chain()
              .deleteRange(range)
              .insertContent([
                { type: 'inlineCondition', attrs: { tagType: 'if', condition: DEFAULT_CONDITION } },
                { type: 'inlineCondition', attrs: { tagType: 'endif', condition: '' } },
              ])
              .setNodeSelection(range.from)
              .run();
            return;
          }
          requestNewConditionFocus();
          chain()
            .deleteRange(range)
            .insertContent({
              type: 'conditionalBlock',
              content: [
                { type: 'conditionalBranch', attrs: { branchType: 'if', condition: DEFAULT_CONDITION }, content: [{ type: 'paragraph' }] },
                { type: 'conditionalBranch', attrs: { branchType: 'else', condition: '' }, content: [{ type: 'paragraph' }] },
              ],
            })
            .run();
        },
      }),
    ];
  },
});
