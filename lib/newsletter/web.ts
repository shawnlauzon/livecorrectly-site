import { getNewsletterSendDates, getNewsletterEngagement } from '@/lib/db';
import { loadAllNewsletterIssues, type RawNewsletterIssue } from './loader';
import { resolveNewsletterHtml } from './resolve';
import type { EngagementData } from './resolve';
import type { EmailChartData } from '@/lib/hd-chart/parse-for-email';
import { SAMPLE_CHART } from './sample-chart';
import { slugify } from './slugify';
import { firstIssueImage } from './lead-magnet-card';

export interface WebNewsletter {
  slug: string;
  number: number;
  /** Publication (newsletter) this issue belongs to — used for the admin editor URL */
  newsletterId: number;
  /** Display title (from subject) */
  title: string;
  /** SEO-only description (used in metadata, not displayed on index) */
  description: string;
  /** Short teaser shown on the index page (from preview) */
  preview: string;
  /** First image URL from the body, or null if none */
  thumbnailUrl: string | null;
  publishedAt: string;
  /** Whether this newsletter has been sent (has a DB send record) */
  published: boolean;
  /** HTML rendered from editor content */
  bodyHtml: string;
  /** Postscripts (plain text) */
  ps: string[];
  /** Rendered against SAMPLE_CHART because the reader has no chart */
  usesSampleChart: boolean;
}

/**
 * Editor HTML is a complete email document (doctype, <html>, <head>, <body>).
 * Return only the <body> contents so the page doesn't nest a second
 * <html>/<body> inside the article (browsers hoist those attributes onto the
 * real root, causing a hydration mismatch). Fragments are returned unchanged.
 */
export function extractBodyContent(html: string): string {
  const match = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  return match ? match[1] : html;
}

/** Strip inline style="..." attributes so web CSS can style the content cleanly. */
function stripInlineStyles(html: string): string {
  return html.replace(/(<\w+)?(\s+style="([^"]*)")/gi, (_match, tag: string | undefined, _attr: string, style: string) => {
    // A Section block's cell keeps its padding: that's its indent
    const padding = tag?.toLowerCase() === '<td' ? style.match(/(?:^|;)\s*(padding\s*:[^;]*)/i)?.[1].trim() : undefined;
    return `${tag ?? ''}${padding ? ` style="${padding}"` : ''}`;
  });
}

/** Add id attributes to h2/h3/h4 tags for anchor linking. */
function addHeadingIds(html: string): string {
  return html.replace(
    /<(h[2-4])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (_match, tag: string, attrs: string, content: string) => {
      // Don't overwrite an existing id
      if (/\bid=/.test(attrs)) return _match;
      const id = slugify(content);
      if (!id) return _match;
      return `<${tag}${attrs} id="${id}">${content}</${tag}>`;
    },
  );
}

/**
 * The body of an issue (or lead magnet) for one web reader. Pipeline:
 * 1. Start from editor HTML (bodyHtml), unwrapped to its <body> contents
 * 2. Strip inline style attributes for clean web CSS
 * 3. Add heading IDs for anchor linking
 * 4. Resolve Liquid conditionals, output tags ({{ var | filter }}) and
 *    {{{contact.key}}} variables
 *
 * `useSampleChart` renders against SAMPLE_CHART with chart values highlighted.
 * `engagement` is loaded for the reader when not given (callers that also
 * render the P.S. pass it, so it's read once).
 */
export async function renderIssueBodyForWeb(
  raw: RawNewsletterIssue,
  reader: WebReader,
  options: { useSampleChart?: boolean; engagement?: EngagementData | null } = {},
): Promise<string> {
  const { useSampleChart = false } = options;
  const engagement = options.engagement !== undefined ? options.engagement : await loadEngagement(reader);
  let html = stripInlineStyles(extractBodyContent(raw.bodyHtml));
  html = addHeadingIds(html);
  const resolved = await resolveNewsletterHtml(html, resolveOptions(raw, reader, useSampleChart, engagement));
  return raw.leadMagnet ? joinAdjacentLists(resolved) : resolved;
}

/** A list's end and the next list's start, with only space or emptied Liquid tag spans between them. */
const LIST_SEAM_RE = /<\/ul\s*>(?:\s|<span\b[^>]*>\s*<\/span\s*>)*<ul\b[^>]*>/g;

/**
 * A lead magnet's bullets are often one-item lists, each in its own if-then,
 * so a reader's bullets would show as separate lists, spaced apart. Join
 * lists that nothing but space or emptied tags separate into one.
 */
export function joinAdjacentLists(html: string): string {
  return html.replace(LIST_SEAM_RE, '');
}

/** An issue's postscripts as its web page shows them to `reader` (see renderIssueBodyForWeb()). */
export async function renderPostscriptsForWeb(
  raw: RawNewsletterIssue,
  reader: WebReader,
  options: { useSampleChart?: boolean; engagement?: EngagementData | null } = {},
): Promise<string[]> {
  const engagement = options.engagement !== undefined ? options.engagement : await loadEngagement(reader);
  return Promise.all(raw.rawPs.map(ps =>
    resolveNewsletterHtml(ps, resolveOptions(raw, reader, options.useSampleChart ?? false, engagement)),
  ));
}

/** Opened/sent data for engagement conditionals; null without a subscriber. */
async function loadEngagement(reader: WebReader): Promise<EngagementData | null> {
  if (!reader.subscriberId) return null;
  return { newsletters: await getNewsletterEngagement(reader.subscriberId) };
}

function resolveOptions(
  raw: RawNewsletterIssue,
  reader: WebReader,
  useSampleChart: boolean,
  engagement: EngagementData | null,
) {
  const { chart, subscriberId, firstName, lastName } = reader;
  return {
    chart: useSampleChart ? SAMPLE_CHART : chart,
    highlightChartValues: useSampleChart,
    mode: 'web' as const,
    firstName,
    lastName,
    subscriberId,
    newsletterNumber: raw.number,
    slug: raw.slug,
    engagement,
    // A lead magnet is written for the reader throughout: no "Just for you" box per if-then
    boxConditionals: !raw.leadMagnet,
  };
}

/**
 * Render a RawNewsletterIssue for web display: the body
 * (renderIssueBodyForWeb), the postscripts and the thumbnail.
 * Returns null if the newsletter has no slug (email-only issue).
 */
async function renderForWeb(
  raw: RawNewsletterIssue,
  publishedAt: string,
  published: boolean,
  reader: WebReader = {},
  useSampleChart = false,
): Promise<WebNewsletter | null> {
  if (!raw.slug) return null;

  // Extract thumbnail from original editor HTML (before style stripping); a
  // lead magnet placed in the issue counts as an image (its plain address's)
  const thumbnailUrl = firstIssueImage(raw.bodyHtml);

  const engagement = await loadEngagement(reader);

  return {
    slug: raw.slug,
    number: raw.number,
    newsletterId: raw.newsletterId,
    title: raw.subject,
    description: raw.description,
    preview: raw.preview,
    thumbnailUrl,
    publishedAt,
    published,
    bodyHtml: await renderIssueBodyForWeb(raw, reader, { useSampleChart, engagement }),
    ps: await renderPostscriptsForWeb(raw, reader, { useSampleChart, engagement }),
    usesSampleChart: useSampleChart,
  };
}

/** Who is reading a web issue — drives chart conditionals and name variables. */
export interface WebReader {
  chart?: EmailChartData | null;
  subscriberId?: string;
  firstName?: string;
  lastName?: string;
}

/**
 * Load all newsletters that have a `slug` and have been sent (recorded in the DB),
 * sorted newest-first (one-offs are placed among the series issues by send date). In development, also includes unsent newsletters with
 * `published: false` so they can be previewed during authoring.
 */
export async function getWebNewsletters(
  /** Unsent issues (with a slug) too, marked unpublished: the admin session (lib/admin-session.ts) */
  options: { includeDrafts?: boolean } = {},
): Promise<WebNewsletter[]> {
  const sendDates = await getNewsletterSendDates();
  const showDrafts = process.env.NODE_ENV === 'development' || options.includeDrafts === true;
  const all = await loadAllNewsletterIssues();

  const series: WebNewsletter[] = [];
  const oneOffs: WebNewsletter[] = [];
  for (const [num, raw] of all) {
    const sentAt = sendDates.get(num);

    if (!sentAt && !showDrafts) continue;

    try {
      const publishedAt = sentAt ?? new Date().toISOString();
      const parsed = await renderForWeb(raw, publishedAt, !!sentAt);
      if (parsed) (raw.oneOff ? oneOffs : series).push(parsed);
    } catch (error) {
      console.error(
        `Failed to render newsletter #${num} (${raw.slug ?? 'no-slug'}):`,
        error
      );
      // Continue processing other newsletters
    }
  }

  // Series issues newest first, by number
  series.sort((a, b) => b.number - a.number);

  // A one-off has no place in the series, so it sits by its send date: above
  // the newest series issue published on or before it
  const results = [...series];
  oneOffs.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  for (const oneOff of oneOffs) {
    const at = results.findIndex(n => n.publishedAt <= oneOff.publishedAt);
    results.splice(at === -1 ? results.length : at, 0, oneOff);
  }
  return results;
}

/**
 * Get a single newsletter by its slug.
 * When chart is provided, conditional blocks are evaluated against it;
 * otherwise the issue is rendered against SAMPLE_CHART with chart values highlighted.
 */
export async function getWebNewsletter(
  slug: string,
  reader: WebReader = {},
  /** An unsent issue too, marked unpublished: the admin session (lib/admin-session.ts) */
  options: { includeDrafts?: boolean } = {},
): Promise<WebNewsletter | null> {
  const sendDates = await getNewsletterSendDates();
  const showDrafts = process.env.NODE_ENV === 'development' || options.includeDrafts === true;
  const all = await loadAllNewsletterIssues();

  for (const [num, raw] of all) {
    if (raw.slug !== slug) continue;
    const sentAt = sendDates.get(num);
    if (!sentAt && !showDrafts) return null;
    const publishedAt = sentAt ?? new Date().toISOString();
    try {
      return await renderForWeb(raw, publishedAt, !!sentAt, reader, !reader.chart);
    } catch (error) {
      console.error(
        `Failed to render newsletter #${num} (${slug}):`,
        error
      );
      throw error; // Re-throw for single newsletter to show error page
    }
  }

  return null;
}

/**
 * All published slugs — for generateStaticParams.
 */
export async function getAllSlugs(): Promise<string[]> {
  return (await getWebNewsletters()).map((n) => n.slug);
}

/**
 * Build a map of old slug → current slug for all newsletters that declare old-slugs.
 * Used to issue permanent redirects when visitors hit a renamed URL.
 */
export async function getSlugRedirects(): Promise<Map<string, string>> {
  const all = await loadAllNewsletterIssues();
  const redirects = new Map<string, string>();
  for (const [, raw] of all) {
    if (!raw.slug) continue;
    for (const old of raw.oldSlugs) {
      redirects.set(old, raw.slug);
    }
  }
  return redirects;
}
