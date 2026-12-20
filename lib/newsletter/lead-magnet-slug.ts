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
  "newsletter",
  "privacy",
  "see-your-design",
  "thank-you",
  "widget-test",
  "work",
  "work-with-me",
  "year-ahead",
  // next.config.ts redirect/rewrite sources
  "chart",
  "i",
  // Top-level public/ entries
  "fake-mmi-response.json",
  "generator-button.gif",
  "hero-advisor.jpeg",
  "hero-classic-builder.jpeg",
  "hero-evaluator.jpeg",
  "hero-express-builder.jpeg",
  "hero-initiator.jpeg",
  "hero-photo.jpg",
  "ra-uru-hu-headshot.jpg",
  "shawn-lauzon-headshot.jpg",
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

const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** null when the slug is usable; otherwise a short admin-facing message.
 *  `otherSlugs`: other lead magnets' current and old slugs, and newsletter
 *  issues' current and old slugs. */
export function leadMagnetSlugError(
  slug: string,
  taken: { otherSlugs: string[] },
): string | null {
  if (!SLUG_FORMAT.test(slug)) {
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
