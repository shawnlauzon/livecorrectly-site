// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { setAdminPassword, clearAdminPassword } from '@/lib/admin-client-auth';

type BeforeSend = (event: { url: string }) => { url: string } | null;
const captured: { beforeSend?: BeforeSend } = {};
vi.mock('@vercel/analytics/next', () => ({
  Analytics: ({ beforeSend }: { beforeSend: BeforeSend }) => {
    captured.beforeSend = beforeSend;
    return null;
  },
}));

import SiteAnalytics from '@/components/site-analytics';

afterEach(() => clearAdminPassword());

describe('SiteAnalytics (Vercel Web Analytics)', () => {
  it('sends a real visitor\'s page view and drops the admin\'s', () => {
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('https://www.livecorrectly.com/year-ahead');
    renderToStaticMarkup(<SiteAnalytics />);
    const event = { url: 'https://www.livecorrectly.com/year-ahead' };
    expect(captured.beforeSend?.(event)).toBe(event);
    setAdminPassword('pw');
    expect(captured.beforeSend?.(event)).toBeNull();
  });
});
