import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ getLeadMagnetBySlug: vi.fn() }));

import { getLeadMagnetBySlug } from '@/lib/db';
import { EMAILED_PAGES, findLinkedPage } from '@/lib/linked-page';
import { RESERVED_SLUGS } from '@/lib/newsletter/lead-magnet-slug';

describe('pages an emailed link opens', () => {
  it('keeps every code page key out of the lead magnets’ addresses', () => {
    for (const key of Object.keys(EMAILED_PAGES)) expect(RESERVED_SLUGS.has(key)).toBe(true);
  });

  it('finds a code page without asking the database', async () => {
    expect(await findLinkedPage('soulpreneur-speaker')).toEqual({
      slug: 'soulpreneur-speaker',
      title: 'your free Level 1 session',
      path: '/thank-you/soulpreneur-speaker',
    });
    expect(getLeadMagnetBySlug).not.toHaveBeenCalled();
  });

  it('finds a lead magnet by its slug', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue({ slug: 'attract-clients', subject: 'Attract clients' } as never);
    expect(await findLinkedPage('attract-clients')).toEqual({
      slug: 'attract-clients',
      title: 'Attract clients',
      path: '/attract-clients',
    });
  });

  it('is null for an unknown or malformed slug, or an object property name', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue(null);
    expect(await findLinkedPage('nope')).toBeNull();
    expect(await findLinkedPage('../admin')).toBeNull();
    expect(await findLinkedPage('constructor')).toBeNull();
  });
});
