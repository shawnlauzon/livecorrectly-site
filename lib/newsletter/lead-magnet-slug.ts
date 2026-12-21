// A lead magnet is served at its own top-level address, /<slug>. Static
// routes win over the dynamic [leadMagnet] route, so a slug equal to an
// existing top-level path would be unreachable. This list keeps them apart;
// tests/lead-magnet-slug.test.ts fails when a new top-level route is missing.

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // Folders in app/ and app/(public)/ (route groups unwrapped, (home) excluded)
  "admin",
  "api",
  "r",
  "test",
  "austin",
  "call",
  "chart-preview",
  "design",
  "free-guide-to-flow",
  "guide",
  "magic-link",
  "newsletter",
  "privacy",
  "see-your-design",
  "sign-up",
  "thank-you",
  "widget-test",
  "work",
  "work-with-me",
  "year-ahead",
  // next.config.ts redirect/rewrite sources
  "chart",
  "i",
  // EMAILED_PAGES keys (lib/linked-page.ts): link emails resolve them like a lead magnet's slug
  "soulpreneur-speaker",
  // Top-level public/ folders (files with a dot can never pass the slug format)
  "soulpreneurs",
  // Metadata routes
  "robots.txt",
  "sitemap.xml",
  "icon.png",
  "apple-icon.png",
  "favicon.ico",
  "opengraph-image",
  "twitter-image",
  // Framework
  "_next",
]);

/** Shape of a lead magnet's slug, which is also its address (/<slug>). */
export const LEAD_MAGNET_SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** null when the slug is usable; otherwise a short admin-facing message.
 *  `otherSlugs`: other lead magnets' current and old slugs, and newsletter
 *  issues' current and old slugs. */
export function leadMagnetSlugError(
  slug: string,
  taken: { otherSlugs: string[] },
): string | null {
  if (!LEAD_MAGNET_SLUG_FORMAT.test(slug)) {
    return "Use lowercase letters, numbers and single hyphens only.";
  }
  if (RESERVED_SLUGS.has(slug)) {
    return "That address is reserved for a page on the site.";
  }
  if (taken.otherSlugs.includes(slug)) {
    return "That address is already used by another lead magnet or issue.";
  }
  return null;
}
