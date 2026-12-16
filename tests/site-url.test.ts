import { describe, it, expect } from 'vitest';
import { CONTACT_EMAIL } from '@/lib/site-url';

describe('site-url', () => {
  it('exports the contact address', () => {
    expect(CONTACT_EMAIL).toBe('shawn@livecorrectly.com');
  });
});
