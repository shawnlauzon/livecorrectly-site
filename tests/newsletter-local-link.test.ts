import { describe, it, expect } from 'vitest';
import { LOCAL_URL_VAR, replaceLocalUrl } from '@/lib/newsletter/local-link';
import { extractDynamicSections, resolveLiquid, resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { validateLinkHref } from '@/app/admin/newsletters/[id]/[number]/link-href';
import { SAMPLE_CHART } from '@/lib/newsletter/sample-chart';
import { PRODUCTION_URL } from '@/lib/site-url';

const ID = '11111111-2222-3333-4444-555555555555';
const UTM = 'utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_7';
const LINK = '<a href="{{local_url}}">Are you in Austin?</a>';
const CONDITIONAL = `{% if career_type == "${SAMPLE_CHART.careerDesign}" %}<p>x</p>{% endif %}`;

// {{local_url}}: the reader's link to the "Are you in Austin?" page.
describe('{{local_url}}', () => {
  it('is the variable name the editor accepts as a link address', () => {
    expect(LOCAL_URL_VAR).toBe('local_url');
    expect(validateLinkHref(' {{ local_url }} ', false)).toBe('{{local_url}}');
  });

  it('carries the reader id and email UTMs in email', () => {
    expect(replaceLocalUrl(LINK, ID, 7, 'email')).toBe(
      `<a href="${PRODUCTION_URL}/austin?s=${ID}&${UTM}">Are you in Austin?</a>`,
    );
  });

  it('is the plain page on the web (the page knows the reader from the cookie)', () => {
    expect(replaceLocalUrl(LINK, ID, 7, 'web')).toBe(`<a href="${PRODUCTION_URL}/austin">Are you in Austin?</a>`);
  });

  it('resolveSubscriberLinks resolves it with the broadcast placeholder', () => {
    const out = resolveSubscriberLinks(LINK, { subscriberId: '{{{contact.neon_id}}}', slug: 'seven', newsletterNumber: 7 });
    expect(out).toContain(`href="${PRODUCTION_URL}/austin?s={{{contact.neon_id}}}&${UTM}"`);
  });

  it('resolveNewsletterHtml personalizes it in email mode, even alongside Liquid', async () => {
    const out = await resolveNewsletterHtml(CONDITIONAL + LINK, {
      chart: SAMPLE_CHART, mode: 'email', subscriberId: ID, newsletterNumber: 7,
    });
    expect(out).toContain(`href="${PRODUCTION_URL}/austin?s=${ID}&${UTM}"`);
  });

  it('survives the Liquid engine and is not made a Resend contact property', async () => {
    expect(await resolveLiquid(CONDITIONAL + LINK, { chart: SAMPLE_CHART })).toContain('href="{{local_url}}"');
    const { broadcastTemplate } = extractDynamicSections(CONDITIONAL + LINK, 7, 1);
    expect(broadcastTemplate).toContain('href="{{local_url}}"');
    expect(broadcastTemplate).not.toContain('contact.local_url');
  });
});
