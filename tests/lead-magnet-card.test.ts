// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { leadMagnetCardToken, replaceLeadMagnetCards } from '@/lib/newsletter/lead-magnet-card';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import { injectEmailChrome } from '@/lib/newsletter/inject-chrome';

const ID = '11111111-1111-4111-8111-111111111111';
const token = leadMagnetCardToken('attract-clients', 'The Correct* Guide to Attracting Clients');
const body = `<p>Before</p><p style="margin:0">${token}</p><p>After</p>`;

const saved = process.env.APP_URL;
beforeEach(() => { process.env.APP_URL = 'https://www.livecorrectly.com'; });
afterEach(() => {
  if (saved === undefined) delete process.env.APP_URL;
  else process.env.APP_URL = saved;
});

const parts = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const a = doc.querySelector('a')!;
  const img = doc.querySelector('img')!;
  return { href: a.getAttribute('href'), src: img.getAttribute('src'), alt: img.getAttribute('alt'), doc };
};

describe('leadMagnetCardToken', () => {
  it('carries the slug and the title', () => {
    expect(token).toBe('[[lead-magnet attract-clients|The Correct* Guide to Attracting Clients]]');
  });

  it('marks one with the reader\'s own link turned off', () => {
    expect(leadMagnetCardToken('attract-clients', 'Guide', { shared: true })).toBe('[[lead-magnet attract-clients shared|Guide]]');
  });

  it('keeps characters that would end the token out of the title', () => {
    expect(leadMagnetCardToken('x', 'A | B ]] C')).toBe('[[lead-magnet x|A B C]]');
  });
});

describe('replaceLeadMagnetCards', () => {
  it("in email shows the reader's own image, linked to their own page", () => {
    const { href, src, alt } = parts(replaceLeadMagnetCards(body, ID, 12, 'email'));
    expect(src).toBe(`https://www.livecorrectly.com/api/lead-magnet-image/attract-clients?s=${ID}`);
    expect(href).toBe(
      `https://www.livecorrectly.com/attract-clients?s=${ID}&utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_12`,
    );
    expect(alt).toBe('The Correct* Guide to Attracting Clients');
  });

  it('in a broadcast uses the Resend placeholder for the reader', () => {
    const html = replaceLeadMagnetCards(body, '{{{contact.neon_id}}}', 12, 'email');
    expect(html).toContain('/api/lead-magnet-image/attract-clients?s={{{contact.neon_id}}}');
    expect(html).toContain('/attract-clients?s={{{contact.neon_id}}}&utm_source=livecorrectly');
  });

  it("on the web, with no reader to name, shows the plain address's image and page", () => {
    const { href, src } = parts(replaceLeadMagnetCards(body, ID, 12, 'web'));
    expect(src).toBe('https://www.livecorrectly.com/api/lead-magnet-image/attract-clients');
    expect(href).toBe('https://www.livecorrectly.com/attract-clients');
  });

  it("with the reader's own link off, gives every reader the plain address, safe to share", () => {
    const shared = `<p>${leadMagnetCardToken('attract-clients', 'Guide', { shared: true })}</p>`;
    const { href, src } = parts(replaceLeadMagnetCards(shared, ID, 12, 'email'));
    expect(src).toBe('https://www.livecorrectly.com/api/lead-magnet-image/attract-clients');
    expect(href).toBe('https://www.livecorrectly.com/attract-clients?utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_12');
    expect(replaceLeadMagnetCards(shared, '{{{contact.neon_id}}}', 12, 'email')).not.toContain('contact.neon_id');
  });

  it('reads a shared token broken across lines', () => {
    const wrapped = '<p>[[lead-magnet\n attract-clients\n shared|Guide]]</p>';
    expect(parts(replaceLeadMagnetCards(wrapped, ID, 12, 'email')).src).not.toContain('?s=');
  });

  it('replaces only the token paragraph, keeping the rest', () => {
    const html = replaceLeadMagnetCards(body, ID, 12, 'email');
    expect(html.startsWith('<p>Before</p>')).toBe(true);
    expect(html.endsWith('<p>After</p>')).toBe(true);
    expect(html).not.toContain('[[lead-magnet');
  });

  it('reads a token the pretty-printed editor HTML broke across lines', () => {
    const wrapped = '<p>\n  [[lead-magnet\n  attract-clients|The Correct* Guide to\n      Attracting Clients]]\n</p>';
    const { src, alt } = parts(replaceLeadMagnetCards(wrapped, ID, 12, 'email'));
    expect(src).toContain('/api/lead-magnet-image/attract-clients?s=');
    expect(alt).toBe('The Correct* Guide to Attracting Clients');
  });

  it('keeps a quote in the title from breaking the alt attribute', () => {
    const html = replaceLeadMagnetCards(`<p>${leadMagnetCardToken('x', 'Say "yes"')}</p>`, ID, 1, 'email');
    expect(parts(html).alt).toBe('Say "yes"');
  });
});

describe('treated as an image in email', () => {
  it('gets the room above images and the caption spacing an editor image gets', () => {
    const withCaption = `<p>Before</p><p>${token}</p><p style="margin:0"><em>Your guide</em></p>`;
    const sent = injectEmailChrome(
      `<html><body>${replaceLeadMagnetCards(withCaption, ID, 12, 'email')}</body></html>`,
      { unsubscribeUrl: 'https://x/u', postscripts: [] },
    );
    expect(sent).toMatch(/<img [^>]*style="margin-top:32px;/);
    expect(sent).toContain('style="margin:0;margin-bottom:24px"><em>Your guide</em>');
  });
});

describe('every send path places the card', () => {
  it('resolveSubscriberLinks() (direct sends and broadcasts)', () => {
    const html = resolveSubscriberLinks(body, { subscriberId: ID, slug: null, newsletterNumber: 12 });
    expect(parts(html).src).toContain(`?s=${ID}`);
  });

  it('resolveNewsletterHtml() survives Liquid, in email and on the web', async () => {
    const email = await resolveNewsletterHtml(body, { subscriberId: ID, newsletterNumber: 12, mode: 'email' });
    expect(parts(email).src).toContain(`?s=${ID}`);
    const web = await resolveNewsletterHtml(body, { subscriberId: ID, newsletterNumber: 12, mode: 'web' });
    expect(parts(web).src).toBe('https://www.livecorrectly.com/api/lead-magnet-image/attract-clients');
  });
});
