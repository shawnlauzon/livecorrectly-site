import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ getNewsletterEngagement: vi.fn(async () => []) }));

import { renderIssueBodyForWeb } from '@/lib/newsletter/web';
import { parseChartForEmail } from '@/lib/hd-chart/parse-for-email';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import { chartWith } from './helpers/chart-with';

const chart = parseChartForEmail(chartWith({}), null);
// Shaped like the editor's saved HTML: one-item lists, each in its own if-then
const body = [
  '<h3>Keeping it going</h3>',
  '<span>{% if career_type != "Initiator" %}</span><ul style="margin:0"><li><p>One</p></li></ul><span>{% endif %}</span\n>',
  '<span>{% if career_type == "Initiator" %}</span><ul><li><p>Hidden</p></li></ul><span>{% endif %}</span>',
  '<ul><li><p>Two</p></li></ul>',
  '<p>After</p><ul><li><p>Three</p></li></ul>',
].join('\n');
const issue = (leadMagnet: boolean) => ({ number: 1, slug: 'x', bodyHtml: body, leadMagnet } as unknown as RawNewsletterIssue);
const reader = { chart, subscriberId: null, firstName: 'Pat', lastName: null };
const lists = (html: string) => (html.match(/<ul\b/g) ?? []).length;

describe('lists on a lead magnet page', () => {
  it('join when only if-then tags or space separate them', async () => {
    const html = await renderIssueBodyForWeb(issue(true), reader as never, { engagement: null });
    expect(lists(html)).toBe(2);
    expect(html).toMatch(/One<\/p><\/li>[\s\S]*<li><p>Two/);
    expect(html).not.toContain('Hidden');
  });

  it('stay as they are in a newsletter issue', async () => {
    const html = await renderIssueBodyForWeb(issue(false), reader as never, { engagement: null });
    expect(lists(html)).toBe(3);
  });
});
