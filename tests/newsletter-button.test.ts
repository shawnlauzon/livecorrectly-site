// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@react-email/editor/extensions';
import { EmailTheming } from '@react-email/editor/plugins';
import { composeReactEmail } from '@react-email/editor/core';
import { NewsletterButton, NEWSLETTER_THEME } from '@/app/admin/newsletters/[id]/[number]/newsletter-theme';
import { EMAIL_COLORS } from '@/lib/email/colors';
import { injectEmailChrome } from '@/lib/newsletter/inject-chrome';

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

  it('is centered unless moved', async () => {
    expect(await composeButton()).toMatch(/<td align="center" data-id="__react-email-column"/);
    expect(await composeButton({ alignment: 'left' })).toMatch(/<td align="left" data-id="__react-email-column"/);
  });
});
