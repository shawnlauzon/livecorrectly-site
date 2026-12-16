/**
 * Email font stacks. Most clients (Gmail, Outlook) ignore web fonts, so emails
 * use system fonts everyone has — Georgia headings, Helvetica body — and every
 * reader sees the same thing. The site's own fonts are in app/layout.tsx.
 */
export const EMAIL_HEADING_FONT = 'Georgia,serif';
export const EMAIL_BODY_FONT = 'Helvetica,Arial,sans-serif';

/**
 * Newsletter body text size. The editor's theme sizes text in em, so this is
 * the base for both the sent email (injectEmailChrome) and the newsletter
 * editor, which then shows text at the size readers get.
 */
export const EMAIL_BODY_FONT_SIZE = '16px';
