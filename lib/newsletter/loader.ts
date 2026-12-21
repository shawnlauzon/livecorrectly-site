import type { LeadMagnetMetadata } from './lead-magnet';
import { getDbNewsletterIssues } from '@/lib/db';

/**
 * Raw newsletter issue content from the DB.
 * No rendering has been applied — consumers render for their target (email vs web).
 */
export interface RawNewsletterIssue {
  number: number;
  /** Publication (newsletter) this issue belongs to */
  newsletterId: number;
  /** Subject line — template variables ({{firstName}}, etc.) still intact */
  subject: string;
  preview: string;
  /** URL-safe slug for the web version, or null if email-only */
  slug: string | null;
  /** SEO description */
  description: string;
  /** Previous slugs that should redirect to the current slug */
  oldSlugs: string[];
  /** Raw postscript strings (variables intact) */
  rawPs: string[];
  /** TipTap editor JSON */
  bodyJson: unknown;
  /** Pre-rendered HTML from the visual editor */
  bodyHtml: string;
  /** Stable key assignments for Liquid dynamic sections (null if no Liquid) */
  liquidSectionMap: LiquidSectionMap | null;
  /**
   * Sent once to everyone or to chosen segments, outside the series: never
   * advances anyone. Like a series issue, it is on the web only when it has a
   * slug. See lib/newsletter/one-off.ts.
   */
  oneOff: boolean;
  /**
   * A lead magnet: a personalized page at its own top-level address, never
   * part of the series, the library or any send. Issue queries filter these
   * out. See lib/newsletter/lead-magnet.ts.
   */
  leadMagnet: boolean;
  /** Settings only some issues use (a lead magnet's landing pitch and button wording); {} when none */
  metadata: LeadMagnetMetadata;
  /** Last-modified timestamp (ISO 8601) for optimistic locking */
  updatedAt: string;
  /**
   * Creation timestamp (ISO 8601). Moves with the content when issues are
   * reordered or renumbered, so it identifies the issue where `number` can't.
   */
  createdAt: string;
}

/**
 * Stable key mapping for Liquid dynamic sections in a newsletter.
 * Keys are reused across schedule runs; removed sections free their key
 * but the index is never reused (monotonically increasing).
 */
export interface LiquidSectionMap {
  /** Current section property keys in order, e.g. ["n1_08_s1", "n1_08_s2"] */
  keys: string[];
  /** Next index to assign (only increments), e.g. 3 */
  nextIndex: number;
}

/** Cached raw newsletter issues loaded from DB, keyed by number */
let nlCache: Map<number, RawNewsletterIssue> | null = null;

/**
 * Load all newsletter issues from the DB.
 * In production, results are cached for the process lifetime.
 * In development, DB is re-queried on every call so edits are reflected.
 */
async function loadAll(): Promise<Map<number, RawNewsletterIssue>> {
  if (nlCache && process.env.NODE_ENV === 'production') return nlCache;

  nlCache = await getDbNewsletterIssues();
  return nlCache;
}

/**
 * Load a single newsletter issue by its number (matches subscriber.next_step).
 * Returns null if the newsletter issue doesn't exist.
 */
export async function loadNewsletterIssue(step: number): Promise<RawNewsletterIssue | null> {
  const all = await loadAll();
  return all.get(step) ?? null;
}

/**
 * Load all newsletter issues as a Map keyed by number.
 */
export async function loadAllNewsletterIssues(): Promise<Map<number, RawNewsletterIssue>> {
  return loadAll();
}

/** How many newsletter issues are available in the DB. */
export async function getNewsletterIssueCount(): Promise<number> {
  const all = await loadAll();
  return all.size;
}

/** The highest newsletter issue number in the DB, or 0 if none exist. */
export async function getMaxNewsletterIssueNumber(): Promise<number> {
  const all = await loadAll();
  const keys = [...all.keys()];
  return keys.length > 0 ? Math.max(...keys) : 0;
}

/** Sorted array of all newsletter issue numbers in the DB. */
export async function getNewsletterIssueNumbers(): Promise<number[]> {
  const all = await loadAll();
  return [...all.keys()].sort((a, b) => a - b);
}

/** Clear the cache (useful for tests). */
export function clearNewsletterIssueCache(): void {
  nlCache = null;
}
