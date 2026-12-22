import { describe, it, expect } from 'vitest';
import { renderNewsletterEmail } from '@/lib/newsletter/email-template';

const DOC = '<html><head></head><body style="x"><table><tr><td>BODY CONTENT</td></tr></table></body></html>';

describe('a note’s links in an email', () => {
  it('are filled in for the reader, like a P.S.', () => {
    const html = renderNewsletterEmail({
      bodyHtml: DOC,
      unsubscribeUrl: '#',
      ps: [],
      note: 'Are you <a href="{{local_url}}">in Austin</a>?',
      oneOff: false,
      library: { subscriberId: 'sub-1', newsletterNumber: 7 },
      share: { slug: 'seven', newsletterNumber: 7 },
    });
    const link = /<a href="([^"]+)"[^>]*>in Austin<\/a>/.exec(html);
    expect(link?.[1]).toContain('/austin?s=sub-1');
    expect(html).not.toContain('{{local_url}}');
  });

  it('resolve a relative link to the reader’s design page', () => {
    const html = renderNewsletterEmail({
      bodyHtml: DOC,
      unsubscribeUrl: '#',
      ps: [],
      note: 'See <a href="/lunar-cycle" data-relative="true">your cycle</a>.',
      oneOff: false,
      library: { subscriberId: 'sub-1', newsletterNumber: 7 },
      share: { slug: 'seven', newsletterNumber: 7 },
    });
    const link = /<a href="([^"]+)"[^>]*>your cycle<\/a>/.exec(html);
    expect(link?.[1]).toContain('/see-your-design/sub-1/lunar-cycle');
  });
});
