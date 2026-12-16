import { describe, it, expect } from 'vitest';
import { injectEmailChrome } from '../lib/newsletter/inject-chrome';
import { EMAIL_COLORS } from '../lib/email/colors';

// The editor's theme writes its default blue on every body link, and a P.S.
// link has no style at all (the email client's own blue). Every link in an
// issue's email is the brand action color instead.
const EDITOR_LINK_STYLE = 'color:#0670DB;text-decoration-line:none;text-decoration:underline';

function render(body: string, postscripts: string[] = []): string {
  return injectEmailChrome(
    `<html><head></head><body><table><tr><td style="font-family:sans-serif;font-size:1em">${body}</td></tr></table></body></html>`,
    { unsubscribeUrl: 'https://example.com/u', postscripts },
  );
}

describe('link color in issue emails', () => {
  it('turns the editor blue on body links into the brand color', () => {
    const html = render(`<p><a href="https://x.com" style="${EDITOR_LINK_STYLE}">read</a></p>`);
    expect(html).toContain(
      `<a href="https://x.com" style="color:${EMAIL_COLORS.action};text-decoration-line:none;text-decoration:underline">read</a>`,
    );
    expect(html).not.toMatch(/#0670DB/i);
  });

  it('finds the style on a link written over several lines, as saved issues are', () => {
    const html = render(`<a\n  href="https://x.com"\n  rel="noopener"\n  style="${EDITOR_LINK_STYLE}"\n>read</a>`);
    expect(html).toContain(`style="color:${EMAIL_COLORS.action};`);
  });

  it('leaves a link that sets its own color, and button colors, alone', () => {
    const own = '<a href="https://x.com" style="color:#8C4A6B">plum</a>';
    const button = '<a href="https://x.com" style="background-color:#0F6F65;color:#FFFFFF">Go</a>';
    const html = render(own + button);
    expect(html).toContain(own);
    expect(html).toContain(button);
  });

  it('gives a P.S. link the brand color and an underline', () => {
    const html = render('<p>Body</p>', ['See <a href="https://x.com/i/a.jpg">the chart</a>.']);
    expect(html).toContain(
      `See <a href="https://x.com/i/a.jpg" style="color:${EMAIL_COLORS.action};text-decoration:underline;">the chart</a>.`,
    );
  });

  it('keeps the style a P.S. link already has', () => {
    const html = render('<p>Body</p>', ['<a href="https://x.com" style="color:#8C4A6B">plum</a>']);
    expect(html).toContain('<a href="https://x.com" style="color:#8C4A6B">plum</a>');
  });
});
