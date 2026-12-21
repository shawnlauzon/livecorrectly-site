import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ getNewsletterEngagement: vi.fn(async () => []) }));

import { renderIssueBodyForWeb } from '@/lib/newsletter/web';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';

// A Section block as the editor saves it: a table whose cell carries the padding
const body = '<table role="presentation" style="box-sizing:border-box"><tbody><tr>'
  + '<td style="padding:10px 20px 10px 20px;color:red"><p style="margin:0">Indented</p></td></tr></tbody></table>';
const issue = { number: 1, slug: 'x', bodyHtml: body, leadMagnet: false } as unknown as RawNewsletterIssue;
const reader = { chart: null, subscriberId: null, firstName: 'Pat', lastName: null };

describe('a section on the web', () => {
  it('keeps its padding, so it’s indented as in the editor and email', async () => {
    const html = await renderIssueBodyForWeb(issue, reader as never, { engagement: null });
    expect(html).toContain('<td style="padding:10px 20px 10px 20px">');
  });

  it('still loses every other inline style', async () => {
    const html = await renderIssueBodyForWeb(issue, reader as never, { engagement: null });
    expect(html).not.toContain('color:red');
    expect(html).not.toContain('margin:0');
    expect(html).not.toContain('box-sizing');
  });
});
