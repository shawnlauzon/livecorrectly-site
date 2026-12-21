import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ getNewsletterEngagement: vi.fn(async () => []) }));

import { renderIssueBodyForWeb } from '@/lib/newsletter/web';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import { chartWith } from './helpers/chart-with';

const chart = parseChartForEmail(chartWith({ channels: [[12, 22]], personality: [12, 22] }), null);
// Shaped like the editor's saved HTML: each Liquid tag is a bare <span>
const body = [
  '<span>{% if career_type != "Initiator" %}</span><ul><li><p>Hello</p></li></ul><span>{% endif %}</span>',
  '<span>{% if missing_piece != "" %}</span><p>Missing</p><span>{% else %}</span><p>Whole</p><span>{% endif %}</span>',
  '<p>[[just-for-you]]</p><p>Picked out</p><p>[[/just-for-you]]</p>',
].join('');
const issue = (leadMagnet: boolean) => ({ number: 20001, slug: 'x', bodyHtml: body, leadMagnet } as unknown as RawNewsletterIssue);
const reader = { chart, subscriberId: null, firstName: 'Pat', lastName: null };

describe('"Just for you" boxes on the web', () => {
  it('box an issue’s if-then sections', async () => {
    const html = await renderIssueBodyForWeb(issue(false), reader as never, { engagement: null });
    expect(html).toContain('Just for you (Not Initiator)');
  });

  it('leave a lead magnet’s if-then sections unboxed, since the whole page is personal', async () => {
    const html = await renderIssueBodyForWeb(issue(true), reader as never, { engagement: null });
    expect(html).toContain('Hello');
    expect(html).not.toMatch(/Just for you \(/);
  });

  it('still box a lead magnet’s own "Just for you" block', async () => {
    const html = await renderIssueBodyForWeb(issue(true), reader as never, { engagement: null });
    expect(html.match(/class="just-for-you"/g)).toHaveLength(1);
  });

});
