import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { render } from 'react-email';
import { Welcome1 } from '@/emails/welcome1';
import { Welcome2 } from '@/emails/welcome2';
import { Welcome3 } from '@/emails/welcome3';

// The welcome emails also render as web pages (/newsletter/welcome/<n>). Web
// mode drops the email chrome and swaps the lines that only make sense in an
// inbox; email output must stay exactly as it was.

const TEMPLATES = [
  ['welcome 1', (web?: boolean) => <Welcome1 {...Welcome1.PreviewProps} web={web} />],
  ['welcome 2', (web?: boolean) => <Welcome2 {...Welcome2.PreviewProps} web={web} />],
  ['welcome 3', (web?: boolean) => <Welcome3 {...Welcome3.PreviewProps} web={web} />],
] as const;

describe.each(TEMPLATES)('%s', (name, el) => {
  it('renders the email unchanged when web is off', async () => {
    expect(await render(el(false))).toBe(await render(el(undefined)));
  });

  // Snapshots taken from the email templates before web mode existed: the
  // emails people receive must not change.
  it('renders the same email as before web mode', async () => {
    await expect(await render(el(undefined))).toMatchFileSnapshot(
      `./__snapshots__/${name.replace(' ', '')}.email.html`,
    );
  });

  it('drops the email chrome in web mode but keeps the signature', async () => {
    const out = await render(el(true));
    expect(out).not.toContain('Unsubscribe');
    expect(out).not.toContain('Indio Drive');
    expect(out).not.toContain('<html');
    expect(out).toContain('headshot');
  });
});

describe('welcome 1 web wording', () => {
  const web = () => render(<Welcome1 {...Welcome1.PreviewProps} web />);

  it('uses the web wording', async () => {
    const out = await web();
    expect(out).toContain('Over these three emails you&#x27;ll begin to recognize');
    expect(out).toMatch(/<a[^>]*href="\/newsletter\/welcome\/2"[^>]*>The next one<\/a> is where we start\./);
    expect(out).toContain('Last thing, and I read every email:');
    expect(out).toMatch(/<a[^>]*href="mailto:shawn@livecorrectly.com"[^>]*>Email me<\/a> and let me know, because I&#x27;m always improving\./);
  });

  it('drops the email-only wording and UTMs', async () => {
    const out = await web();
    expect(out).not.toContain('Over the next few days');
    expect(out).not.toContain('Tomorrow we start');
    expect(out).not.toContain('every reply');
    expect(out).not.toContain('utm_');
  });
});

describe('welcome 2 web wording', () => {
  const web = () => render(<Welcome2 {...Welcome2.PreviewProps} web />);

  it('asks for an email instead of a reply', async () => {
    const out = await web();
    expect(out).toMatch(/>Email me<\/a> and let me know\./);
    expect(out).toMatch(/>Email me<\/a> and ask about it, and I&#x27;ll send you the link\./);
    expect(out).not.toContain('Hit reply');
    expect(out).not.toContain('Reply to this email');
  });
});

describe('welcome 3 web wording', () => {
  const web = (guideUrl?: string) =>
    render(<Welcome3 {...Welcome3.PreviewProps} guideUrl={guideUrl} web />);

  it('refers to the last email instead of yesterday', async () => {
    const out = await web();
    expect(out).toContain(
      'The last one was a lot of information. This one is something you can use immediately',
    );
    expect(out).not.toContain('Short one today.');
    expect(out).not.toContain('Yesterday was a lot of information');
  });

  it('keeps the look-back exercise', async () => {
    expect(await web()).toContain('Look back at yesterday.');
  });

  it('asks for an email instead of a reply', async () => {
    const out = await web();
    expect(out).toMatch(/>Email me<\/a> and let me know\./);
    expect(out).not.toContain('Hit reply');
  });

  it('links the guide offer to the given address', async () => {
    expect(await web('/guide/buy?s=x')).toContain('href="/guide/buy?s=x"');
  });
});
