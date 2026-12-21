import { getLeadMagnetBySlug } from '@/lib/db';
import { LEAD_MAGNET_SLUG_FORMAT } from '@/lib/newsletter/lead-magnet-slug';

/** The Austin Soulpreneurs guest hosts' thank-you page: a free Level 1 session. */
export const SOULPRENEUR_SPEAKER_PAGE = 'soulpreneur-speaker';

/**
 * Pages written in code that, like a lead magnet, show what they offer only to
 * a known reader. Keyed like a lead magnet's slug: `/sign-up?for=<key>` sends
 * a new sign-up back to `<path>?s=<id>`, and a link request (`/magic-link?for=<key>`,
 * a sign-up's "already signed up" prompt) emails that link, which proves the
 * address. Each key is in RESERVED_SLUGS so no lead magnet takes it.
 */
export const EMAILED_PAGES: Readonly<Record<string, { title: string; path: string }>> = {
  // NEW COPY: the title, as the link email names it
  [SOULPRENEUR_SPEAKER_PAGE]: { title: 'your free Level 1 session', path: '/thank-you/soulpreneur-speaker' },
};

/** A page an emailed link opens: an EMAILED_PAGES entry or a lead magnet. */
export interface LinkedPage {
  slug: string;
  title: string;
  /** Site-relative, e.g. `/attract-clients` */
  path: string;
}

/** The page a sign-up's `page` or a link request names, or null for none. */
export async function findLinkedPage(slug: string): Promise<LinkedPage | null> {
  const page = emailedPage(slug);
  if (page) return page;
  if (!LEAD_MAGNET_SLUG_FORMAT.test(slug)) return null;
  const leadMagnet = await getLeadMagnetBySlug(slug);
  return leadMagnet?.slug ? { slug: leadMagnet.slug, title: leadMagnet.subject, path: `/${leadMagnet.slug}` } : null;
}

/** The EMAILED_PAGES page for a `?for=` value, or null. */
export function emailedPage(key: unknown): LinkedPage | null {
  return typeof key === 'string' && Object.hasOwn(EMAILED_PAGES, key) ? { slug: key, ...EMAILED_PAGES[key] } : null;
}
