import { describe, it, expect } from 'vitest';
import { carryQuery, issueUrl, issueWebUrl, replaceIssueLinks, welcomeEmailUrl } from '@/lib/newsletter/issue-link';
import { replaceDesignedCta } from '@/lib/newsletter/template-variables';
import { shareHref } from '@/lib/newsletter/share';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import { PRODUCTION_URL } from '@/lib/site-url';

const ID = '11111111-2222-3333-4444-555555555555';
const UTM = 'utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_7';
const ISSUE = `${PRODUCTION_URL}/newsletter/giving-thanks`;
const TRACKED = `${ISSUE}?s=${ID}&${UTM}`;
/** The site's host without `www.`, derived from the single source. */
const BARE_HOST = new URL(PRODUCTION_URL).hostname.replace(/^www\./, '');

const a = (href: string, attrs = '') => `<p><a${attrs} href="${href}">read it</a></p>`;
const email = (html: string, id: string | undefined = ID) => replaceIssueLinks(html, id, 7, 'email');

describe('issueUrl', () => {
  it('is the issue page with the subscriber and the email UTMs', () => {
    expect(issueUrl('giving-thanks', ID, 7)).toBe(TRACKED);
  });

  it('carries only the UTMs when the subscriber is unknown', () => {
    expect(issueUrl('giving-thanks', undefined, 7)).toBe(`${ISSUE}?${UTM}`);
  });
});

describe('issueWebUrl', () => {
  it('is the plain public address of the issue', () => {
    expect(issueWebUrl('giving-thanks')).toBe(ISSUE);
  });
});

describe('replaceIssueLinks in email', () => {
  it('adds the subscriber and the email UTMs to a link to another issue', () => {
    expect(email(a(ISSUE))).toBe(a(TRACKED));
  });

  it('adds only the UTMs when the subscriber is unknown', () => {
    expect(replaceIssueLinks(a(ISSUE), undefined, 7, 'email')).toBe(a(`${ISSUE}?${UTM}`));
  });

  it('keeps a Resend placeholder id verbatim', () => {
    const placeholder = '{{{contact.neon_id}}}';
    expect(email(a(ISSUE), placeholder)).toBe(a(`${ISSUE}?s=${placeholder}&${UTM}`));
  });

  it('keeps an id containing replacement patterns verbatim', () => {
    expect(email(a(ISSUE), '$&$1')).toBe(a(`${ISSUE}?s=$&$1&${UTM}`));
  });

  it('keeps the anchor after the query', () => {
    expect(email(a(`${ISSUE}#section`))).toBe(a(`${TRACKED}#section`));
  });

  it('accepts any slug the editor lets an issue have', () => {
    const odd = `${PRODUCTION_URL}/newsletter/Giving_Thanks.2`;
    expect(email(a(odd))).toBe(a(`${odd}?s=${ID}&${UTM}`));
  });

  it('accepts a trailing slash', () => {
    expect(email(a(`${ISSUE}/`))).toBe(a(TRACKED));
  });

  it('accepts the host without www', () => {
    expect(email(a(`https://${BARE_HOST}/newsletter/giving-thanks`))).toBe(a(TRACKED));
  });

  it('accepts http and an upper-case host', () => {
    expect(email(a(`http://WWW.${BARE_HOST.toUpperCase()}/newsletter/giving-thanks`))).toBe(a(TRACKED));
  });

  it('keeps the other attributes of the link, in order', () => {
    const attrs = ' style="color:red" target="_blank"';
    expect(email(a(ISSUE, attrs))).toBe(a(TRACKED, attrs));
  });

  it('keeps attributes that come after the address', () => {
    expect(email(`<a href="${ISSUE}" style="color:red">x</a>`)).toBe(`<a href="${TRACKED}" style="color:red">x</a>`);
  });

  it('rewrites every link to the same issue', () => {
    expect(email(a(ISSUE) + a(ISSUE))).toBe(a(TRACKED) + a(TRACKED));
  });

  it('gives a link to the newsletter index the subscriber and UTMs too', () => {
    expect(email(a(`${PRODUCTION_URL}/newsletter`))).toBe(a(`${PRODUCTION_URL}/newsletter?s=${ID}&${UTM}`));
  });

  it('is unchanged when run twice', () => {
    const html = a(ISSUE) + a(`${PRODUCTION_URL}/newsletter`);
    expect(email(email(html))).toBe(email(html));
  });

  it.each([
    ['already has a query string', `${ISSUE}?utm_source=x`],
    ['has an empty query string', `${ISSUE}?`],
    ['goes deeper than an issue', `${ISSUE}/extra`],
    ['is a different section', `${PRODUCTION_URL}/newsletters/x`],
    ['is a chart page', `${PRODUCTION_URL}/see-your-design/${ID}`],
    ['is a host that only ends like ours', `https://not${BARE_HOST}/newsletter/x`],
    ['is another site', 'https://example.com/newsletter/x'],
    ['has our host only in its path', `https://example.com/${BARE_HOST}/newsletter/x`],
    ['is a share link holding an issue address', shareHref({ slug: 'giving-thanks', newsletterNumber: 7 })],
  ])('leaves a link alone when it %s', (_why, href) => {
    expect(email(a(href))).toBe(a(href));
  });

  it('leaves an issue address in plain text alone', () => {
    const html = `<p>${ISSUE}</p>`;
    expect(email(html)).toBe(html);
  });
});

describe('welcomeEmailUrl', () => {
  it('is the welcome page with the subscriber and the email UTMs', () => {
    expect(welcomeEmailUrl(2, ID, 7)).toBe(`${PRODUCTION_URL}/newsletter/welcome/2?s=${ID}&${UTM}`);
  });

  it('carries only the UTMs when the subscriber is unknown', () => {
    expect(welcomeEmailUrl(2, undefined, 7)).toBe(`${PRODUCTION_URL}/newsletter/welcome/2?${UTM}`);
  });
});

describe('replaceIssueLinks to a welcome email page', () => {
  const WELCOME = `${PRODUCTION_URL}/newsletter/welcome/2`;
  const WELCOME_TRACKED = `${WELCOME}?s=${ID}&${UTM}`;

  it('adds the subscriber and the email UTMs', () => {
    expect(email(a(WELCOME))).toBe(a(WELCOME_TRACKED));
  });

  it('adds only the UTMs when the subscriber is unknown', () => {
    expect(replaceIssueLinks(a(WELCOME), undefined, 7, 'email')).toBe(a(`${WELCOME}?${UTM}`));
  });

  it('accepts a trailing slash and keeps the anchor', () => {
    expect(email(a(`${WELCOME}/#strategy`))).toBe(a(`${WELCOME_TRACKED}#strategy`));
  });

  it('leaves a link that already has a query alone', () => {
    expect(email(a(`${WELCOME}?utm_source=x`))).toBe(a(`${WELCOME}?utm_source=x`));
  });

  it('leaves the link as typed on the web', () => {
    expect(replaceIssueLinks(a(WELCOME), ID, 7, 'web')).toBe(a(WELCOME));
  });
});

describe('replaceIssueLinks on the web', () => {
  it('leaves the link as typed', () => {
    expect(replaceIssueLinks(a(ISSUE), ID, 7, 'web')).toBe(a(ISSUE));
  });
});

describe('replaceDesignedCta', () => {
  it('links to the same address an issue link gets, with its anchor', () => {
    const html = replaceDesignedCta('<p>{{designed:See it#top}}</p>', 'giving-thanks', ID, 7);
    expect(html).toContain(`href="${issueUrl('giving-thanks', ID, 7)}#top"`);
  });
});

describe('issue links in a send', () => {
  const send = (html: string) =>
    resolveSubscriberLinks(html, { subscriberId: ID, slug: 'this-one', newsletterNumber: 7 });

  it('are upgraded on every send path', () => {
    expect(send(a(ISSUE))).toBe(a(TRACKED));
  });

  it('carry the subscriber once, alongside the library link and the designed button', () => {
    const html = send(a(ISSUE) + a('{{library_url}}') + '<p>{{designed:Go}}</p>');
    const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
    expect(hrefs).toEqual([
      TRACKED,
      `${PRODUCTION_URL}/newsletter?s=${ID}&${UTM}`,
      issueUrl('this-one', ID, 7),
    ]);
  });
});

describe('issue links in resolveNewsletterHtml', () => {
  it('are upgraded in the email preview', async () => {
    const html = await resolveNewsletterHtml(a(ISSUE), { subscriberId: ID, newsletterNumber: 7, mode: 'email' });
    expect(html).toBe(a(TRACKED));
  });

  it('stay as typed on the web', async () => {
    const html = await resolveNewsletterHtml(a(ISSUE), { subscriberId: ID, newsletterNumber: 7, mode: 'web' });
    expect(html).toBe(a(ISSUE));
  });
});

describe('carryQuery', () => {
  it('is empty when there is nothing to carry', () => {
    expect(carryQuery({})).toBe('');
  });

  it('keeps the subscriber and the email UTMs of an issue link', () => {
    const params = Object.fromEntries(new URL(TRACKED).searchParams);
    expect(`${ISSUE}${carryQuery(params)}`).toBe(TRACKED);
  });

  it('repeats a parameter given more than once and skips an absent one', () => {
    expect(carryQuery({ a: ['1', '2'], b: undefined })).toBe('?a=1&a=2');
  });

  it('encodes values', () => {
    expect(carryQuery({ q: 'a b&c' })).toBe('?q=a+b%26c');
  });
});
