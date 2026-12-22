import {
  loadNewsletterIssue,
  type RawNewsletterIssue,
} from '@/lib/newsletter/loader';
import { replaceVariables as replaceVars, replaceChartSubpaths, replaceDesignedCta } from './template-variables';
import { resolveLiquid, resolveRelativeLinks } from '@/lib/newsletter/resolve';
import { replaceIssueLinks } from './issue-link';
import { replaceLibraryBlock, replaceLibraryUrl } from '@/lib/newsletter/library-block';
import { replaceShareUrl } from '@/lib/newsletter/share';
import { replaceLocalUrl } from '@/lib/newsletter/local-link';
import { replaceYearAheadUrl } from '@/lib/newsletter/year-ahead-link';
import { replaceLeadMagnetCards } from '@/lib/newsletter/lead-magnet-card';
import { boxJustForYouBlocks } from '@/lib/newsletter/just-for-you';
import type { EngagementData } from '@/lib/newsletter/resolve';
import type { EmailChartData } from '@/lib/hd-chart/parse-for-email';
import { resolvePostscripts } from './postscripts';

export {
  getNewsletterIssueCount,
  getMaxNewsletterIssueNumber,
  getNewsletterIssueNumbers,
  clearNewsletterIssueCache,
} from '@/lib/newsletter/loader';

export interface NewsletterIssue {
  /** Newsletter number (from filename, matches next_step) */
  number: number;
  subject: string;
  preview: string;
  /** URL-safe slug for the web version, or null if email-only */
  slug: string | null;
  /** Email-styled HTML from the visual editor */
  bodyHtml: string;
  /** Postscripts rendered after the signature (plain text) */
  ps: string[];
  /** Sent outside the series (see lib/newsletter/one-off.ts) */
  oneOff: boolean;
}

/**
 * Render a RawNewsletterIssue into email-ready format.
 * Uses the editor's pre-rendered HTML directly; postscripts are plain text.
 */
function renderForEmail(raw: RawNewsletterIssue): NewsletterIssue {
  return {
    number: raw.number,
    subject: raw.subject,
    preview: raw.preview,
    slug: raw.slug,
    bodyHtml: raw.bodyHtml,
    ps: raw.rawPs.map(p => p.trim()),
    oneOff: raw.oneOff,
  };
}

/**
 * Resolve every subscriber-specific link in email body HTML: {{chart:/path}},
 * data-relative links, links to other issues, {{designed:…}} CTAs,
 * {{library_url}}, {{share_url}}, the [[newsletter-library]] block and lead
 * magnets placed in the issue ([[lead-magnet …]]); and
 * box the editor's "Just for you" blocks.
 *
 * Shared by direct sends and both broadcast paths so none of them can skip a step.
 * `subscriberId` may be a Resend placeholder (`{{{contact.neon_id}}}`).
 */
export function resolveSubscriberLinks(
  html: string,
  { subscriberId, slug, newsletterNumber }: {
    subscriberId?: string;
    slug: string | null;
    newsletterNumber: number;
  },
): string {
  let result = replaceChartSubpaths(html, subscriberId, newsletterNumber);
  result = resolveRelativeLinks(result, subscriberId, newsletterNumber);
  result = replaceIssueLinks(result, subscriberId, newsletterNumber, 'email');
  if (subscriberId) {
    result = replaceDesignedCta(result, slug, subscriberId, newsletterNumber);
  }
  result = replaceLibraryUrl(result, subscriberId, newsletterNumber, 'email');
  result = replaceLocalUrl(result, subscriberId, newsletterNumber, 'email');
  result = replaceYearAheadUrl(result, subscriberId, newsletterNumber, 'email');
  result = replaceShareUrl(result, { slug, newsletterNumber });
  result = replaceLibraryBlock(result, subscriberId, newsletterNumber, 'email');
  result = replaceLeadMagnetCards(result, subscriberId, newsletterNumber, 'email');
  return boxJustForYouBlocks(result, 'email');
}

/** The {{firstName}}, {{appUrl}} and {{chartUrl}} values for one reader of an issue. */
export function newsletterTemplateVars(
  firstName: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
): Record<string, string> {
  const appUrl = process.env.APP_URL ?? 'https://www.livecorrectly.com';
  const chartUrl = subscriberId
    ? `${appUrl}/see-your-design/${subscriberId}?utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`
    : '';
  return { firstName, appUrl, chartUrl };
}

/**
 * Replace template variables in a rendered newsletter issue.
 * Builds a variable map from firstName/subscriberId and delegates to the shared replaceVariables().
 */
function replaceNewsletterVariables(newsletter: NewsletterIssue, firstName: string, subscriberId?: string): NewsletterIssue {
  const vars = newsletterTemplateVars(firstName, subscriberId, newsletter.number);
  // Body and P.S. links are filled in alike ({{local_url}}, {{library_url}}, other issues…)
  const links = { subscriberId, slug: newsletter.slug, newsletterNumber: newsletter.number };
  const bodyHtml = resolveSubscriberLinks(replaceVars(newsletter.bodyHtml, vars), links);

  return {
    ...newsletter,
    subject: replaceVars(newsletter.subject, vars),
    preview: replaceVars(newsletter.preview, vars),
    bodyHtml,
    ps: newsletter.ps.map(p => resolveSubscriberLinks(replaceVars(p, vars), links)),
  };
}

/**
 * Get a newsletter issue by its step number (matches subscriber.next_step).
 * Returns null if the newsletter issue doesn't exist.
 * Replaces {{firstName}}, {{appUrl}}, and {{chartUrl}} template variables.
 *
 * When `chart` is provided, Liquid conditionals and output tags are resolved
 * for the subscriber's chart data before variable replacement.
 */
export async function getNewsletterIssue(
  step: number,
  firstName: string,
  chart?: EmailChartData | null,
  subscriberId?: string,
  engagement?: EngagementData | null,
  /** Time-dependent values (yearly cycle, milestone) are as of this moment (default: now) */
  asOf?: Date,
): Promise<NewsletterIssue | null> {
  const raw = await loadNewsletterIssue(step);
  if (!raw) return null;

  if (chart) {
    const resolvedHtml = await resolveLiquid(raw.bodyHtml, { chart, firstName, engagement, asOf });
    const ps = await resolvePostscripts(raw.rawPs, { chart, firstName, engagement, asOf });

    const newsletter: NewsletterIssue = {
      number: raw.number,
      subject: raw.subject,
      preview: raw.preview,
      slug: raw.slug,
      bodyHtml: resolvedHtml,
      ps,
      oneOff: raw.oneOff,
    };

    return replaceNewsletterVariables(newsletter, firstName, subscriberId);
  }

  const newsletter = renderForEmail(raw);
  newsletter.ps = await resolvePostscripts(raw.rawPs, { firstName, engagement, asOf });
  return replaceNewsletterVariables(newsletter, firstName, subscriberId);
}

/**
 * Get a newsletter issue without variable replacement (for testing / introspection).
 */
export async function getNewsletterIssueRaw(step: number): Promise<NewsletterIssue | null> {
  const raw = await loadNewsletterIssue(step);
  if (!raw) return null;
  return renderForEmail(raw);
}
