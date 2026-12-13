import { describe, it, expect } from 'vitest';
import { signupSummary } from '@/lib/signup-summary';

const none = { utm_source: null, utm_medium: null, utm_campaign: null, page: null, austin_local: null };

describe('signupSummary', () => {
  it('shows dashes for a subscriber from before tracking', () => {
    expect(signupSummary(none)).toBe('Came from: — · Page: — · Austin: —');
  });

  it('joins source, medium and campaign', () => {
    expect(
      signupSummary({ utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'spring', page: 'work', austin_local: true }),
    ).toBe('Came from: linkedin / social / spring · Page: work · Austin: Yes');
  });

  it('says No for an unticked Austin box', () => {
    expect(signupSummary({ ...none, utm_source: 'direct', page: 'design', austin_local: false })).toBe(
      'Came from: direct · Page: design · Austin: No',
    );
  });
});
