import { describe, it, expect } from 'vitest';
import { YEAR_AHEAD_URL_VAR, replaceYearAheadUrl } from '@/lib/newsletter/year-ahead-link';
import { extractDynamicSections, resolveLiquid, resolveNewsletterHtml } from '@/lib/newsletter/resolve';
import { resolveSubscriberLinks } from '@/lib/newsletter/email-loader';
import { validateLinkHref } from '@/app/admin/newsletters/[id]/[number]/link-href';
import { SAMPLE_CHART } from '@/lib/newsletter/sample-chart';
import { PRODUCTION_URL } from '@/lib/site-url';

const ID = '11111111-2222-3333-4444-555555555555';
const UTM = 'utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_7';
const LINK = '<a href="{{year_ahead_url}}">Your year ahead</a>';
const CONDITIONAL = `{% if career_type == "${SAMPLE_CHART.careerDesign}" %}<p>x</p>{% endif %}`;

// {{year_ahead_url}}: the reader's link to the Your year ahead offer.
describe('{{year_ahead_url}}', () => {
  it('is the variable name the editor accepts as a link address', () => {
    expect(YEAR_AHEAD_URL_VAR).toBe('year_ahead_url');
    expect(validateLinkHref(' {{ year_ahead_url }} ', false)).toBe('{{year_ahead_url}}');
  });

  it('carries the reader id and email UTMs in email', () => {
    expect(replaceYearAheadUrl(LINK, ID, 7, 'email')).toBe(
      `<a href="${PRODUCTION_URL}/year-ahead?s=${ID}&${UTM}">Your year ahead</a>`,
    );
  });

  it('is the plain page on the web', () => {
    expect(replaceYearAheadUrl(LINK, ID, 7, 'web')).toBe(`<a href="${PRODUCTION_URL}/year-ahead">Your year ahead</a>`);
  });

  it('resolveSubscriberLinks resolves it with the broadcast placeholder (body and P.S.)', () => {
    const out = resolveSubscriberLinks(LINK, { subscriberId: '{{{contact.neon_id}}}', slug: 'seven', newsletterNumber: 7 });
    expect(out).toContain(`href="${PRODUCTION_URL}/year-ahead?s={{{contact.neon_id}}}&${UTM}"`);
  });

  it('resolveNewsletterHtml personalizes it in email mode, even alongside Liquid', async () => {
    const out = await resolveNewsletterHtml(CONDITIONAL + LINK, {
      chart: SAMPLE_CHART, mode: 'email', subscriberId: ID, newsletterNumber: 7,
    });
    expect(out).toContain(`href="${PRODUCTION_URL}/year-ahead?s=${ID}&${UTM}"`);
  });

  it('survives the Liquid engine and is not made a Resend contact property', async () => {
    expect(await resolveLiquid(CONDITIONAL + LINK, { chart: SAMPLE_CHART })).toContain('href="{{year_ahead_url}}"');
    const { broadcastTemplate } = extractDynamicSections(CONDITIONAL + LINK, 7, 1);
    expect(broadcastTemplate).toContain('href="{{year_ahead_url}}"');
    expect(broadcastTemplate).not.toContain('contact.year_ahead_url');
  });
});
