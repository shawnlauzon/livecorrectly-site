import { Plugin, PluginKey, NodeSelection, TextSelection } from '@tiptap/pm/state';
import { Button } from '@react-email/editor/extensions';
import { extendTheme } from '@react-email/editor/plugins';
import { EMAIL_COLORS } from '@/lib/email/colors';
import { EMAIL_BODY_FONT, EMAIL_HEADING_FONT } from '@/lib/email/fonts';

/**
 * The editor's email theme: site fonts for email, and the Button block in the
 * brand's action color (bigger than the editor default). Styles are written
 * inline into the issue when it's saved, so they apply to issues saved after
 * a change.
 */
export const NEWSLETTER_THEME = extendTheme('basic', {
  body: { fontFamily: EMAIL_BODY_FONT },
  h1: { fontFamily: EMAIL_HEADING_FONT },
  h2: { fontFamily: EMAIL_HEADING_FONT },
  h3: { fontFamily: EMAIL_HEADING_FONT },
  list: { paddingBottom: '0.25em' },
  listItem: { paddingTop: '0.1em', paddingBottom: '0.1em' },
  button: {
    backgroundColor: EMAIL_COLORS.action,
    color: EMAIL_COLORS.ground,
    fontSize: '1.125em',
    fontWeight: 600,
    paddingTop: '0.875em',
    paddingBottom: '0.875em',
    paddingLeft: '1.75em',
    paddingRight: '1.75em',
    // The site's buttons are nearly square-cornered
    borderRadius: '2px',
  },
});

/**
 * The editor's Button block, centered unless moved.
 *
 * A button can be dragged, so the browser sometimes selects it as a whole
 * block; typing then would replace the button with a plain paragraph. Here,
 * typing over a selected button replaces its text instead, so it stays a button.
 */
export const NewsletterButton = Button.extend({
  addAttributes() {
    const parent: Record<string, object> = this.parent?.() ?? {};
    return { ...parent, alignment: { ...parent.alignment, default: 'center' } };
  },
  addProseMirrorPlugins() {
    const buttonType = this.type;
    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        key: new PluginKey('newsletterButtonRetype'),
        props: {
          handleTextInput(view, _from, _to, text) {
            const { selection } = view.state;
            if (!(selection instanceof NodeSelection) || selection.node.type !== buttonType) return false;
            const start = selection.from + 1;
            const end = selection.to - 1;
            const tr = view.state.tr.insertText(text, start, end);
            tr.setSelection(TextSelection.create(tr.doc, start + text.length));
            view.dispatch(tr);
            return true;
          },
        },
      }),
    ];
  },
});
