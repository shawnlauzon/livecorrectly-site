// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { StarterKit } from '@react-email/editor/extensions';
import { EmailTheming } from '@react-email/editor/plugins';
import { composeReactEmail } from '@react-email/editor/core';
import { NewsletterButton, NEWSLETTER_THEME } from '@/app/admin/newsletters/[id]/[number]/newsletter-theme';
import { EMAIL_COLORS } from '@/lib/email/colors';
import { injectEmailChrome } from '@/lib/newsletter/inject-chrome';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { validateLinkHref } from '@/app/admin/newsletters/[id]/[number]/link-href';
import { PRODUCTION_URL } from '@/lib/site-url';

const extensions = [
  StarterKit.configure({ CodeBlockPrism: false, Link: false, Button: false }),
  NewsletterButton,
  EmailTheming.configure({ theme: NEWSLETTER_THEME }),
];

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

async function composeButton(attrs: Record<string, string> = {}) {
  editor = new Editor({ extensions, content: { type: 'doc', content: [] } });
  editor.commands.setButton();
  if (attrs.alignment) editor.commands.updateButton({ alignment: attrs.alignment });
  const { html } = await composeReactEmail({ editor });
  return html;
}

/** The button's <a> tag in the email as sent. */
async function sentButtonTag(): Promise<string> {
  const sent = injectEmailChrome(await composeButton(), { unsubscribeUrl: 'https://example.com/u', postscripts: [] });
  return (sent.match(/<a\b[^>]*class="[^"]*\bbutton\b[^"]*"[^>]*>/) ?? [''])[0].replace(/\s+/g, ' ');
}

// A button saved under the editor's old theme (black, small), as composeReactEmail wrote it
const OLD_BUTTON =
  '<html><body><table><tr><td align="left" data-id="__react-email-column"><a class="button" href="https://x.co" ' +
  'style="line-height:100%;display:inline-block;padding-top:7px;padding-right:12px;padding-bottom:7px;padding-left:12px;' +
  'background-color:#000000;color:#ffffff;border-radius:4px;font-weight:500;font-size:0.875em;text-align:center" target="_blank">' +
  '<span>Go</span></a></td></tr></table></body></html>';

describe('newsletter Button block', () => {
  it('is sent in the brand action color with ground-colored text', async () => {
    const tag = (await sentButtonTag()).toLowerCase();
    expect(tag).toContain(`background-color:${EMAIL_COLORS.action.toLowerCase()}`);
    expect(tag).toMatch(new RegExp(`(?<![-\\w])color:${EMAIL_COLORS.ground.toLowerCase()}`));
  });

  it('is sent bigger than the editor default (0.875em text)', async () => {
    const tag = await sentButtonTag();
    expect(tag).not.toContain('font-size:0.875em');
    expect(tag).toContain('font-size:18px');
  });

  it('restyles buttons saved under the old black theme too', () => {
    const tag = (injectEmailChrome(OLD_BUTTON, { unsubscribeUrl: 'https://example.com/u', postscripts: [] })
      .match(/<a\b[^>]*class="button"[^>]*>/) ?? [''])[0];
    expect(tag).toContain(`background-color:${EMAIL_COLORS.action}`);
    expect(tag).not.toContain('#000000');
    expect(tag).not.toContain('padding-top:7px');
    expect(tag).toContain('display:inline-block');
  });

  it('has room above and below it', async () => {
    const sent = injectEmailChrome(await composeButton(), { unsubscribeUrl: 'https://example.com/u', postscripts: [] });
    expect(sent).toMatch(/<td align="center" data-id="__react-email-column" style="padding-top:24px;padding-bottom:24px">\s*<a\b[^>]*class="button"/);
    const old = injectEmailChrome(OLD_BUTTON, { unsubscribeUrl: 'https://example.com/u', postscripts: [] });
    expect(old).toContain('<td align="left" data-id="__react-email-column" style="padding-top:24px;padding-bottom:24px"><a class="button"');
  });

  it('is centered unless moved', async () => {
    expect(await composeButton()).toMatch(/<td align="center" data-id="__react-email-column"/);
    expect(await composeButton({ alignment: 'left' })).toMatch(/<td align="left" data-id="__react-email-column"/);
  });
});

describe('renaming a button in the editor', () => {
  function buttonEditor() {
    editor = new Editor({ extensions, content: { type: 'doc', content: [] } });
    editor.commands.setButton();
    let pos = -1;
    editor.state.doc.descendants((node, p) => {
      if (node.type.name === 'button') pos = p;
    });
    return { e: editor, pos };
  }
  const blocks = (e: Editor) => {
    const body = e.state.doc.child(0);
    return Array.from({ length: body.childCount }, (_, i) => [body.child(i).type.name, body.child(i).textContent]);
  };

  it('typing over the whole selected button replaces its text and keeps it a button', () => {
    const { e, pos } = buttonEditor();
    e.view.dispatch(e.state.tr.setSelection(NodeSelection.create(e.state.doc, pos)));
    const { from, to } = e.state.selection;
    // What the browser does with a keypress while the block is selected
    const handled = e.view.someProp('handleTextInput', (f) => f(e.view, from, to, 'S', () => e.state.tr));
    if (!handled) e.view.dispatch(e.state.tr.insertText('S', from, to));
    e.commands.insertContent('ee your year ahead');
    expect(blocks(e)?.[0]).toEqual(['button', 'See your year ahead']);
    expect(e.state.doc.child(0).child(0).attrs.alignment).toBe('center');
  });
});

describe('a button linking to a link variable', () => {
  it('the button link form accepts {{year_ahead_url}} and the other link variables', () => {
    expect(validateLinkHref(' {{ year_ahead_url }} ', false)).toBe('{{year_ahead_url}}');
    expect(validateLinkHref('{{local_url}}', false)).toBe('{{local_url}}');
    expect(validateLinkHref('https://example.com/x', false)).toBe('https://example.com/x');
    expect(validateLinkHref('not a link', false)).toBeNull();
  });

  it('becomes the reader\'s own link in the email', async () => {
    editor = new Editor({ extensions, content: { type: 'doc', content: [] } });
    editor.commands.setButton();
    editor.commands.updateButton({ href: '{{year_ahead_url}}' });
    const { html } = await composeReactEmail({ editor });
    const sent = resolveSubscriberLinks(html, { subscriberId: '{{{contact.neon_id}}}', slug: 'x', newsletterNumber: 7 });
    expect(sent).toMatch(new RegExp(`<a[^>]*class="button"[^>]*href="${PRODUCTION_URL}/year-ahead\\?s=\\{\\{\\{contact\\.neon_id\\}\\}\\}&`));
  });
});
