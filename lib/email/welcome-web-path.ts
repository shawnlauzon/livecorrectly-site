/**
 * Site path of a welcome email's web page. Its own module with no imports, so
 * the welcome templates can link to each other without an import cycle
 * (welcome-web.ts reads the templates' subjects).
 */
export function welcomeWebPath(step: number): string {
  return `/newsletter/welcome/${step}`;
}
