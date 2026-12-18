import { describe, it, expect } from 'vitest';
import {
  LIBRARY_BLOCK_COPY,
  LIBRARY_BLOCK_TOKEN,
} from '../lib/newsletter/library-block';
import {
  NEW_ONE_OFF_BODY,
  type TiptapNode,
  withLibraryBlock,
  withoutLibraryBlock,
} from '../lib/newsletter/one-off-library-block';
import { resolveNewsletterHtml } from '../lib/newsletter/resolve';
import { renderNewsletterEmail } from '../lib/newsletter/email-template';

const TOKEN_P = `<p style="margin:0">${LIBRARY_BLOCK_TOKEN}</p>`;

const doc = (...content: TiptapNode[]) => ({ type: 'doc', content });
const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const heading = (level: number, text: string) => ({
  type: 'heading',
  attrs: { level },
  content: [{ type: 'text', text }],
});
const BLOCK = { type: 'contentBlock' };

describe('a new one-off', () => {
  it('starts with the library block in its body, which the editor can delete', () => {
    expect(NEW_ONE_OFF_BODY.json.content?.[0]).toEqual(BLOCK);
    expect(NEW_ONE_OFF_BODY.html).toContain(LIBRARY_BLOCK_TOKEN);
  });
});

describe('withLibraryBlock (an issue becoming a one-off)', () => {
  it('puts the block just before the first h1 or h2', () => {
    const body = withLibraryBlock({
      json: doc(para('INTRO'), heading(3, 'SMALL'), heading(2, 'FIRST')),
      html: '<body><p>INTRO</p><h3>SMALL</h3><h2\n style="x">FIRST</h2></body>',
    });
    expect(body.json.content).toEqual([
      para('INTRO'), heading(3, 'SMALL'), BLOCK, heading(2, 'FIRST'),
    ]);
    const html = body.html;
    expect(html.indexOf(LIBRARY_BLOCK_TOKEN)).toBeGreaterThan(html.indexOf('SMALL'));
    expect(html.indexOf(LIBRARY_BLOCK_TOKEN)).toBeLessThan(html.indexOf('FIRST'));
  });

  it('puts the block at the start when there is no h1 or h2', () => {
    const body = withLibraryBlock({
      json: doc(para('INTRO')),
      html: '<body style="x"><p>INTRO</p></body>',
    });
    expect(body.json.content).toEqual([BLOCK, para('INTRO')]);
    expect(body.html.indexOf(LIBRARY_BLOCK_TOKEN)).toBeGreaterThan(body.html.indexOf('<body'));
    expect(body.html.indexOf(LIBRARY_BLOCK_TOKEN)).toBeLessThan(body.html.indexOf('INTRO'));
  });

  it("doesn't add a second block when the body already has one", () => {
    const body = { json: doc(para('INTRO'), BLOCK), html: `<body><p>INTRO</p>${TOKEN_P}</body>` };
    expect(withLibraryBlock(body)).toEqual(body);
  });
});

describe('withoutLibraryBlock (an issue becoming a series issue)', () => {
  it('removes the block, since series issues get one automatically', () => {
    const body = withoutLibraryBlock({
      json: doc(BLOCK, para('INTRO'), BLOCK),
      html: `<body>${TOKEN_P}<p>INTRO</p>${TOKEN_P}</body>`,
    });
    expect(body.json.content).toEqual([para('INTRO')]);
    expect(body.html).toBe('<body><p>INTRO</p></body>');
  });
});

describe("a one-off's email", () => {
  it('shows the library block where the body has it, once', async () => {
    const { html } = withLibraryBlock({
      json: doc(para('INTRO'), heading(2, 'FIRST')),
      html: '<html><body><p>INTRO</p><h2>FIRST</h2></body></html>',
    });
    const resolved = await resolveNewsletterHtml(html, {
      mode: 'email',
      subscriberId: 'sub-123',
      newsletterNumber: 10007,
    });
    const email = renderNewsletterEmail({
      bodyHtml: resolved,
      unsubscribeUrl: '#',
      ps: [],
      oneOff: true,
      library: { subscriberId: 'sub-123', newsletterNumber: 10007 },
      share: null,
    });
    const block = email.indexOf(LIBRARY_BLOCK_COPY.heading);
    expect(block).toBeGreaterThan(email.indexOf('INTRO'));
    expect(block).toBeLessThan(email.indexOf('FIRST'));
    expect(email.split(LIBRARY_BLOCK_COPY.heading)).toHaveLength(2);
  });
});
