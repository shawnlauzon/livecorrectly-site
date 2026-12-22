import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/lib/db', () => ({ getDbNewsletterIssues: vi.fn() }));

import { getDbNewsletterIssues } from '@/lib/db';
import { loadNewsletterIssue } from '@/lib/newsletter/loader';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';

const issue = (subject: string) =>
  new Map([[14, { number: 14, subject } as RawNewsletterIssue]]);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('loadNewsletterIssue', () => {
  it('reads what is saved now, also in production (several server instances; one keeps no stale copy)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.mocked(getDbNewsletterIssues)
      .mockResolvedValueOnce(issue('How you’re designed to get client'))
      .mockResolvedValueOnce(issue('How you’re designed to get clients'));

    expect((await loadNewsletterIssue(14))?.subject).toBe('How you’re designed to get client');
    expect((await loadNewsletterIssue(14))?.subject).toBe('How you’re designed to get clients');
  });
});
