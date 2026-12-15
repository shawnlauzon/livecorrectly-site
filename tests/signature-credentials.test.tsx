import { describe, it, expect } from 'vitest';
import { render, Tailwind } from 'react-email';
import { Signature } from '@/emails/components/signature';
import { signatureFragment } from '@/lib/newsletter/chrome-fragments';

const CREDENTIALS = ['Certified Living Your Design Guide', 'Certified Human Design Career &amp; Business Consultant'];

describe('signature credentials', () => {
  it('are in the newsletter signature', () => {
    const html = signatureFragment('https://example.com');
    for (const line of CREDENTIALS) expect(html).toContain(line);
    expect(html).not.toContain('BG5');
  });

  it('are in the welcome-email signature', async () => {
    const html = await render(<Tailwind><Signature /></Tailwind>);
    for (const line of CREDENTIALS) expect(html).toContain(line);
    expect(html).not.toContain('BG5');
  });
});
