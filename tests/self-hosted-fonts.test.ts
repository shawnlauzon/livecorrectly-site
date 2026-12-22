import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

// next/font/google downloads the fonts from Google during the build. On Vercel
// that download sometimes fails, and Turbopack then fails the whole build
// ("Can't resolve '@vercel/turbopack-next/internal/font/google/font'"). The
// fonts are kept in assets/fonts and loaded with next/font/local instead.
describe('fonts', () => {
  it('are self-hosted: nothing imports next/font/google', () => {
    let hits = '';
    try {
      hits = execFileSync('git', ['grep', '-lE', `from ['"]next/font/google`, '--', 'app', 'components', 'lib', 'emails'], {
        encoding: 'utf8',
      });
    } catch (e) {
      // git grep exits 1 when nothing matches, which is the passing case
      if ((e as { status?: number }).status !== 1) throw e;
    }
    expect(hits.trim()).toBe('');
  });
});
