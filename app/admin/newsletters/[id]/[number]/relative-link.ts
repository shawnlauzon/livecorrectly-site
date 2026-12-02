import { Link } from '@react-email/editor/extensions';

/** The editor's Link mark, extended to store a `data-relative` attribute. */
export const RelativeLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-relative': {
        default: null,
        parseHTML: (el: HTMLElement) =>
          el.getAttribute('data-relative') === 'true' ? 'true' : null,
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs['data-relative'] === 'true' ? { 'data-relative': 'true' } : {},
      },
    };
  },
});
