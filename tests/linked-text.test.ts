import { describe, it, expect } from 'vitest';
import { docToLinkedText, linkedTextToDoc } from '@/lib/newsletter/linked-text';

const roundTrip = (value: string, multiline: boolean) => docToLinkedText(linkedTextToDoc(value, multiline), multiline);

describe('a P.S. or note in the linked-text box', () => {
  it('shows a link as linked words', () => {
    expect(linkedTextToDoc('Are you <a href="{{local_url}}">in Austin</a>?', false)).toEqual({
      type: 'doc',
      content: [{
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Are you ' },
          { type: 'text', text: 'in Austin', marks: [{ type: 'link', attrs: { href: '{{local_url}}', relative: false } }] },
          { type: 'text', text: '?' },
        ],
      }],
    });
  });

  it('keeps saved P.S.s and notes exactly as they are', () => {
    for (const saved of [
      'If you\'d like to receive notice, <a href="{{local_url}}">tell me here</a> that you live in Austin.',
      'So I looked at <a href="https://www.livecorrectly.com/i/newsletter-images/1.png">my transit chart</a> (similar), and saw. ',
      'See <a href="/lunar-cycle" data-relative="true">your cycle</a> & <b>more</b> &amp; {{ first_name }}',
      '<a href="https://x/&quot;a">quoted</a> and <a href="https://x"></a> empty',
      '',
    ]) {
      expect(roundTrip(saved, false)).toBe(saved);
    }
  });

  it('keeps a note’s lines and blank lines', () => {
    const note = 'Live in Austin? <a href="{{local_url}}">Let me know</a> so that I can invite you!\n\nSecond paragraph\nsame paragraph';
    expect(linkedTextToDoc(note, true).content).toHaveLength(4);
    expect(roundTrip(note, true)).toBe(note);
  });

  it('saves linked words as the link tag, a relative link with data-relative', () => {
    const doc = {
      type: 'doc' as const,
      content: [{
        type: 'paragraph' as const,
        content: [
          { type: 'text' as const, text: 'See ' },
          { type: 'text' as const, text: 'your', marks: [{ type: 'link' as const, attrs: { href: '/lunar-cycle', relative: true } }] },
          { type: 'text' as const, text: ' cycle', marks: [{ type: 'link' as const, attrs: { href: '/lunar-cycle', relative: true } }] },
          { type: 'text' as const, text: '.' },
        ],
      }],
    };
    expect(docToLinkedText(doc, false)).toBe('See <a href="/lunar-cycle" data-relative="true">your cycle</a>.');
  });

  it('puts several pasted lines on one line in a P.S.', () => {
    expect(docToLinkedText(linkedTextToDoc('one\ntwo', true), false)).toBe('one two');
  });
});

describe('linkedTextWords', () => {
  it('is the note’s words without its link tags', async () => {
    const { linkedTextWords } = await import('@/lib/newsletter/linked-text');
    expect(linkedTextWords('Live in Austin? <a href="{{local_url}}">Let me know</a>!\n\nBye'))
      .toBe('Live in Austin? Let me know!\n\nBye');
  });
});
