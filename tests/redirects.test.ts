import { describe, it, expect } from 'vitest';
import nextConfig from '../next.config';

async function rules() {
  return (await nextConfig.redirects!()) as { source: string; destination: string; permanent?: boolean }[];
}

describe('redirects', () => {
  it('sends the old signup addresses to /design permanently', async () => {
    const r = await rules();
    for (const source of ['/see-your-design', '/chart']) {
      expect(r).toContainEqual({ source, destination: '/design', permanent: true });
    }
  });

  it('leaves the design pages under /see-your-design/ alone', async () => {
    const r = await rules();
    expect(r.some((rule) => rule.source.startsWith('/see-your-design/'))).toBe(false);
  });

  it('never sets a query on the destination, so the visitor’s own query is kept', async () => {
    expect((await rules()).every((rule) => !rule.destination.includes('?'))).toBe(true);
  });
});
