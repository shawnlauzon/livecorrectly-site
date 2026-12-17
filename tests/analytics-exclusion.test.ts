// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isExcludedFromAnalytics, ANALYTICS_EXCLUSION_SCRIPT } from '@/lib/analytics-exclusion';
import { track } from '@/lib/analytics';
import { setAdminPassword, clearAdminPassword } from '@/lib/admin-client-auth';

/** Point the page at `url` (happy-dom's own API; not on the standard Window type). */
function visit(url: string) {
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(url);
}

beforeEach(() => {
  clearAdminPassword();
  visit('https://www.livecorrectly.com/year-ahead?s=abc');
});
afterEach(() => {
  clearAdminPassword();
  delete (window as { gtag?: unknown }).gtag;
});

describe('isExcludedFromAnalytics', () => {
  it('counts an ordinary visitor on the live site', () => {
    expect(isExcludedFromAnalytics()).toBe(false);
  });

  it('counts the live site without www too', () => {
    visit('https://livecorrectly.com/year-ahead');
    expect(isExcludedFromAnalytics()).toBe(false);
  });

  it('skips a browser signed in to /admin', () => {
    setAdminPassword('pw');
    expect(isExcludedFromAnalytics()).toBe(true);
  });

  it('skips admin preview views (?preview=true)', () => {
    visit('https://www.livecorrectly.com/see-your-design/abc?preview=true');
    expect(isExcludedFromAnalytics()).toBe(true);
  });

  it('skips preview deployments and local copies', () => {
    visit('https://livecorrectly-site-abc123-shawnlauzons-projects.vercel.app/year-ahead');
    expect(isExcludedFromAnalytics()).toBe(true);
    visit('http://localhost:3000/year-ahead');
    expect(isExcludedFromAnalytics()).toBe(true);
  });
});

describe('track()', () => {
  it('sends events for an ordinary visitor', () => {
    const gtag = vi.fn();
    (window as { gtag?: unknown }).gtag = gtag;
    track('year_ahead_step', { step: 'offer' });
    expect(gtag).toHaveBeenCalledWith('event', 'year_ahead_step', { step: 'offer' });
  });

  it('sends nothing for the admin', () => {
    const gtag = vi.fn();
    (window as { gtag?: unknown }).gtag = gtag;
    setAdminPassword('pw');
    track('year_ahead_step', { step: 'offer' });
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe('ANALYTICS_EXCLUSION_SCRIPT (for the inline GA4 page-view script)', () => {
  const run = () => new Function(`return (${ANALYTICS_EXCLUSION_SCRIPT})`)() as boolean;

  it('agrees with isExcludedFromAnalytics', () => {
    expect(run()).toBe(false);
    setAdminPassword('pw');
    expect(run()).toBe(true);
    clearAdminPassword();
    visit('https://www.livecorrectly.com/x?preview=true');
    expect(run()).toBe(true);
    visit('http://localhost:3000/x');
    expect(run()).toBe(true);
  });
});
