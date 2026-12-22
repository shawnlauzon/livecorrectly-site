import { loadNewsletterIssue } from '@/lib/newsletter/loader';
import { hasLiquidConditionals, hasLiquidOutputTags } from '@/lib/newsletter/resolve';
import { injectEmailChrome } from './inject-chrome';
import { resolveSubscriberLinks } from './email-loader';
import type { SharedIssue } from './share';

interface RenderNewsletterEmailOptions {
  bodyHtml: string;
  unsubscribeUrl: string;
  ps: string[];
  /** Issue preview text, rendered as the hidden inbox preheader */
  preview?: string;
  /**
   * Shared note shown above the issue body. Its links are filled in for the
   * reader `library` names, for issue `share`, like a P.S.'s.
   */
  note?: string;
  /**
   * A one-off isn't an issue of the series, so it goes without the Permission
   * Slip masthead and the automatic newsletter library block.
   * Required so every send path decides.
   */
  oneOff: boolean;
  /**
   * Who the newsletter library block (before the article's first h1/h2) links for.
   * Required so every send path decides; null leaves the block out, as does `oneOff`.
   */
  library: { subscriberId: string; newsletterNumber: number } | null;
  /**
   * The issue the automatic share line shares (shown only when it has a slug).
   * Required so every send path decides; null leaves the line out.
   */
  share: SharedIssue | null;
}

/**
 * Whether a newsletter requires per-subscriber rendering.
 * True if the newsletter has Liquid conditional blocks in the HTML.
 *
 * Used by the cron to decide between transactional (per-subscriber) and
 * Resend Broadcast API (single API call) sending paths.
 */
export async function requiresPerSubscriberRendering(number: number): Promise<boolean> {
  const raw = await loadNewsletterIssue(number);
  if (!raw) return false;
  if (hasLiquidConditionals(raw.bodyHtml)) return true;
  if (hasLiquidOutputTags(raw.bodyHtml)) return true;

  return false;
}

/**
 * Render a newsletter email by injecting chrome (logo, signature, footer)
 * into the composeReactEmail() HTML output.
 *
 * The bodyHtml from composeReactEmail() is already a complete HTML document.
 * This function injects shared email chrome directly into that document,
 * avoiding the double-nested <html> problem that occurred when wrapping
 * bodyHtml inside EmailLayout (another complete HTML document).
 *
 * Returns a ready-to-send HTML string.
 */
/**
 * Replace raw Vercel Blob URLs with proxied URLs through the sending domain.
 * Gmail and other providers flag emails where image hosts don't match the
 * sender domain — this rewrites them to go through www.livecorrectly.com/i/.
 */
function rewriteBlobUrls(html: string): string {
  const appUrl = process.env.APP_URL ?? 'https://www.livecorrectly.com';
  return html.replace(
    /https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//g,
    `${appUrl}/i/`,
  );
}

export function renderNewsletterEmail({
  bodyHtml,
  unsubscribeUrl,
  ps,
  preview,
  note,
  oneOff,
  library,
  share,
}: RenderNewsletterEmailOptions): string {
  return injectEmailChrome(rewriteBlobUrls(bodyHtml), {
    unsubscribeUrl,
    postscripts: ps,
    preheader: preview,
    note: note && resolveSubscriberLinks(note, {
      subscriberId: library?.subscriberId,
      slug: share?.slug ?? null,
      newsletterNumber: share?.newsletterNumber ?? library?.newsletterNumber ?? 0,
    }),
    masthead: !oneOff,
    library: oneOff ? undefined : library ?? undefined,
    share: share ?? undefined,
  });
}
