import { describe, it, expect, beforeEach, vi } from 'vitest';
import { noteFragment, preheaderFragment } from '../lib/newsletter/chrome-fragments';
import { injectEmailChrome } from '../lib/newsletter/inject-chrome';
import { LIBRARY_BLOCK_COPY } from '../lib/newsletter/library-block';

const DOC = '<html><head></head><body style="x"><table><tr><td>BODY CONTENT</td></tr></table></body></html>';

describe('noteFragment', () => {
  it('returns an empty string for blank input', () => {
    expect(noteFragment('')).toBe('');
    expect(noteFragment('  \n\n  ')).toBe('');
  });

  it('escapes HTML', () => {
    const html = noteFragment('<b>Hi</b> & "you"');
    expect(html).toContain('&lt;b&gt;Hi&lt;/b&gt; &amp; &quot;you&quot;');
    expect(html).not.toContain('<b>');
  });

  it('splits blank-line-separated paragraphs and keeps single line breaks', () => {
    const html = noteFragment('First line\nsecond line\n\nSecond paragraph');
    expect(html.match(/<p\b/g)).toHaveLength(2);
    expect(html).toContain('First line<br />second line');
    expect(html).toContain('Second paragraph');
  });
});

describe('preheaderFragment', () => {
  it('returns an empty string for blank input', () => {
    expect(preheaderFragment('')).toBe('');
    expect(preheaderFragment('   ')).toBe('');
  });

  it('renders hidden, escaped preview text', () => {
    const html = preheaderFragment('Both <are> true');
    expect(html).toContain('display:none');
    expect(html).toContain('Both &lt;are&gt; true');
  });
});

describe('injectEmailChrome', () => {
  it('sits the note close under the logo, and keeps the logo’s usual gap without one', () => {
    const logoCell = (note: string) => {
      const html = injectEmailChrome(DOC, { appUrl: 'https://example.com', unsubscribeUrl: '#', postscripts: [], note });
      return /<td style="padding:0 0 (\d+)px;"><img src="https:\/\/example\.com\/newsletter\/permission-slip\.png"/.exec(html)?.[1];
    };
    expect(logoCell('NOTE TEXT')).toBe('0');
    expect(logoCell('')).toBe('24');
    expect(logoCell('   ')).toBe('24');
  });

  it('places the preheader right after <body> and the note after the logo, before the body content', () => {
    const html = injectEmailChrome(DOC, {
      appUrl: 'https://example.com',
      unsubscribeUrl: '#',
      postscripts: [],
      preheader: 'PREVIEW TEXT',
      note: 'NOTE TEXT',
    });
    const bodyOpen = html.indexOf('<body');
    const preheader = html.indexOf('PREVIEW TEXT');
    const logo = html.indexOf('permission-slip.png');
    const note = html.indexOf('NOTE TEXT');
    const content = html.indexOf('BODY CONTENT');
    expect(bodyOpen).toBeGreaterThan(-1);
    expect(preheader).toBeGreaterThan(bodyOpen);
    expect(logo).toBeGreaterThan(preheader);
    expect(note).toBeGreaterThan(logo);
    expect(content).toBeGreaterThan(note);
  });

  it('places the library block after the note, before the body content, when the body has no h1 or h2', () => {
    const html = injectEmailChrome(DOC, {
      appUrl: 'https://example.com',
      unsubscribeUrl: '#',
      postscripts: [],
      note: 'NOTE TEXT',
      library: { subscriberId: 'sub-123', newsletterNumber: 10 },
    });
    const logo = html.indexOf('permission-slip.png');
    const note = html.indexOf('NOTE TEXT');
    const library = html.indexOf(LIBRARY_BLOCK_COPY.heading);
    const content = html.indexOf('BODY CONTENT');
    expect(note).toBeGreaterThan(logo);
    expect(library).toBeGreaterThan(note);
    expect(content).toBeGreaterThan(library);
    expect(html).toContain('/newsletter?s=sub-123&');
    expect(html).toContain('utm_campaign=newsletter_10');
  });

  it('places the library block right after the logo when there is no note and no h1 or h2', () => {
    const html = injectEmailChrome(DOC, {
      appUrl: 'https://example.com',
      unsubscribeUrl: '#',
      postscripts: [],
      library: { subscriberId: 'sub-123', newsletterNumber: 10 },
    });
    const logo = html.indexOf('permission-slip.png');
    const library = html.indexOf(LIBRARY_BLOCK_COPY.heading);
    expect(library).toBeGreaterThan(logo);
    expect(html.indexOf('BODY CONTENT')).toBeGreaterThan(library);
  });

  const withBody = (body: string) =>
    `<html><head></head><body style="x"><table><tr><td>${body}</td></tr></table></body></html>`;
  const libraryOptions = {
    appUrl: 'https://example.com',
    unsubscribeUrl: '#',
    postscripts: [],
    note: 'NOTE TEXT',
    library: { subscriberId: 'sub-123', newsletterNumber: 10 },
  };

  it('places the library block just before the first h2 in the article', () => {
    const html = injectEmailChrome(
      withBody('<p>INTRO</p><h2 style="margin:0">FIRST HEADING</h2><p>MIDDLE</p><h2 style="margin:0">SECOND HEADING</h2>'),
      libraryOptions,
    );
    const library = html.indexOf(LIBRARY_BLOCK_COPY.heading);
    expect(library).toBeGreaterThan(html.indexOf('INTRO'));
    expect(library).toBeLessThan(html.indexOf('FIRST HEADING'));
    expect(html.split(LIBRARY_BLOCK_COPY.heading)).toHaveLength(2);
    expect(html).toContain('/newsletter?s=sub-123&');
    // Directly before the heading tag, with nothing in between
    expect(html).toMatch(/<\/table><h2\b[^>]*>FIRST HEADING/);
  });

  it('places the library block just before an h1 that comes first', () => {
    const html = injectEmailChrome(
      withBody('<p>INTRO</p><h1 style="margin:0">TITLE</h1><h2 style="margin:0">SUBHEAD</h2>'),
      libraryOptions,
    );
    const library = html.indexOf(LIBRARY_BLOCK_COPY.heading);
    expect(library).toBeGreaterThan(html.indexOf('INTRO'));
    expect(library).toBeLessThan(html.indexOf('TITLE'));
  });

  it('does not count an h3 as the first heading', () => {
    const html = injectEmailChrome(
      withBody('<p>INTRO</p><h3 style="margin:0">SMALL</h3><p>MORE</p><h2 style="margin:0">BIG</h2>'),
      libraryOptions,
    );
    const library = html.indexOf(LIBRARY_BLOCK_COPY.heading);
    expect(library).toBeGreaterThan(html.indexOf('MORE'));
    expect(library).toBeLessThan(html.indexOf('BIG'));
  });

  it('leaves the article untouched when there is no library block', () => {
    const html = injectEmailChrome(withBody('<p>INTRO</p><h2 style="margin:0">FIRST HEADING</h2>'), {
      appUrl: 'https://example.com', unsubscribeUrl: '#', postscripts: [],
    });
    expect(html).not.toContain(LIBRARY_BLOCK_COPY.heading);
    expect(html).toMatch(/<p>INTRO<\/p><h2\b/);
  });

  it('injects neither when omitted', () => {
    const html = injectEmailChrome(DOC, { appUrl: 'https://example.com', unsubscribeUrl: '#', postscripts: [] });
    expect(html).not.toContain('display:none');
    expect(html).not.toContain('data-newsletter-note');
    expect(html).not.toContain(LIBRARY_BLOCK_COPY.heading);
  });
});

vi.mock('../lib/resend/contacts', () => ({
  getResendClient: vi.fn(),
  ensureNeonIdProperty: vi.fn(),
  ensureChartContactProperties: vi.fn(),
}));
vi.mock('../lib/newsletter/email-loader', () => ({
  getNewsletterIssue: vi.fn(),
  // Link resolution is covered by subscriber-links.test.ts; pass through here
  resolveSubscriberLinks: (html: string) => html,
}));
vi.mock('../lib/newsletter/loader', () => ({ loadNewsletterIssue: vi.fn() }));
vi.mock('../lib/newsletter/email', () => ({ getNewsletterSubject: vi.fn() }));
vi.mock('../lib/newsletter/resolve', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/newsletter/resolve')>()),
  buildContactPropertyValues: vi.fn(),
}));
vi.mock('../lib/db', () => ({
  upsertContactSyncState: vi.fn(),
  getNewsletterNoteForDate: vi.fn(),
  getNextNewsletterNote: vi.fn(),
}));

describe('broadcast rendering', () => {
  beforeEach(async () => {
    const { getNewsletterIssue } = await import('../lib/newsletter/email-loader');
    const { loadNewsletterIssue } = await import('../lib/newsletter/loader');
    const { getNewsletterSubject } = await import('../lib/newsletter/email');
    vi.mocked(getNewsletterIssue).mockResolvedValue({
      number: 9,
      subject: 'Subject',
      preview: 'Issue preview',
      slug: null,
      bodyHtml: DOC,
      ps: [],
      oneOff: false,
    });
    vi.mocked(loadNewsletterIssue).mockResolvedValue({
      number: 9,
      newsletterId: 1,
      subject: 'Hi {{firstName}}',
      preview: 'Preview for {{firstName}}',
      slug: null,
      description: '',
      oldSlugs: [],
      rawPs: [],
      bodyJson: null,
      bodyHtml: DOC,
      liquidSectionMap: null,
      oneOff: false,
      leadMagnet: false,
      metadata: {},
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    vi.mocked(getNewsletterSubject).mockResolvedValue('Subject');
  });

  it('renderNewsletterForBroadcast includes the issue preview and the note', async () => {
    const { renderNewsletterForBroadcast } = await import('../lib/resend/broadcasts');
    const { html } = await renderNewsletterForBroadcast(9, { note: 'Sorry I missed last week' });
    expect(html).toContain('Issue preview');
    expect(html).toContain('Sorry I missed last week');
  });

  it('renderNewsletterForBroadcast omits the note by default', async () => {
    const { renderNewsletterForBroadcast } = await import('../lib/resend/broadcasts');
    const { html } = await renderNewsletterForBroadcast(9);
    expect(html).toContain('Issue preview');
    expect(html).not.toContain('data-newsletter-note');
  });

  it('renderNewsletterForBroadcastWithHtml replaces variables in the preview and includes the note', async () => {
    const { renderNewsletterForBroadcastWithHtml } = await import('../lib/resend/broadcasts');
    const { html } = await renderNewsletterForBroadcastWithHtml(9, DOC, { note: 'A note' });
    expect(html).toContain('Preview for {{{FIRST_NAME|there}}}');
    expect(html).toContain('A note');
  });
});

describe('note lookup by send day', () => {
  it('matches the calendar day in the publication timezone, not UTC', async () => {
    const { getNewsletterNoteForDate: getForDate } = await import('../lib/db');
    vi.mocked(getForDate).mockResolvedValue(null);
    const { getNoteForSend } = await import('../lib/newsletter/notes');
    // 2026-10-08 02:00 UTC is still Oct 7 in Chicago
    await getNoteForSend(1, new Date('2026-10-08T02:00:00Z'), 'America/Chicago');
    expect(getForDate).toHaveBeenCalledWith(1, '2026-10-07');
  });

  it('looks for upcoming notes from today in the publication timezone', async () => {
    const { getNextNewsletterNote: getNext } = await import('../lib/db');
    vi.mocked(getNext).mockResolvedValue(null);
    const { getUpcomingNote } = await import('../lib/newsletter/notes');
    await getUpcomingNote(1, 'America/Chicago', new Date('2026-10-01T04:00:00Z'));
    expect(getNext).toHaveBeenCalledWith(1, '2026-09-30');
  });
});

describe('links in a note', () => {
  it('turns the link buttons’ <a href> into a styled link, keeping other markup escaped', () => {
    const html = noteFragment('See <a href="https://example.com/x?a=1&b=2">this page</a> and <b>that</b>.');
    expect(html).toMatch(/<a href="https:\/\/example\.com\/x\?a=1&amp;b=2" style="[^"]*text-decoration:underline;">this page<\/a>/);
    expect(html).toContain('&lt;b&gt;that&lt;/b&gt;');
  });

  it('leaves a link that isn’t to a web or mail address as text', () => {
    const html = noteFragment('<a href="javascript:alert(1)">x</a>');
    expect(html).not.toContain('<a ');
  });

});
