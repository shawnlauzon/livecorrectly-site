/**
 * Lead magnets are newsletter_issues rows with `lead_magnet = true`, numbered
 * after this base (20001, 20002, …) so they never take a series slot or a
 * one-off number. Code decides whether a row is a lead magnet from its
 * `lead_magnet` column; the base only chooses which numbers they are given.
 */
export const LEAD_MAGNET_NUMBER_BASE = 20000;

/** The address of "How you're designed to attract clients", created from the admin UI. */
export const ATTRACT_CLIENTS_SLUG = 'attract-clients';

/** A reader's attract-clients lead magnet, opened from admin as a preview. */
export function attractClientsHref(subscriberId: string): string {
  return `/${ATTRACT_CLIENTS_SLUG}?s=${subscriberId}&preview=true`;
}

/** Where lead magnets are listed in admin; each is edited at its number under it. */
export const LEAD_MAGNETS_ADMIN_PATH = '/admin/lead-magnets';

export function leadMagnetAdminHref(number: number): string {
  return `${LEAD_MAGNETS_ADMIN_PATH}/${number}`;
}

/**
 * The editor serves issues at /admin/newsletters/<id>/<number> and lead
 * magnets at /admin/lead-magnets/<number>. Opened at the other kind's
 * address, it moves there: a lead magnet to its own address, an issue to the
 * newsletters list (a lead-magnet address names no publication). null = stay.
 */
export function adminEditorRedirect(
  { leadMagnet, newsletterId, number }: { leadMagnet: boolean; newsletterId: string | undefined; number: number },
): string | null {
  if (leadMagnet) return newsletterId === undefined ? null : leadMagnetAdminHref(number);
  return newsletterId === undefined ? '/admin/newsletters' : null;
}

/** An issue's metadata (newsletter_issues.metadata): settings only some issues use. */
export interface LeadMagnetMetadata {
  /** The pitch under the title, on the landing page and a reader's page alike (blank lines separate paragraphs) */
  landingPitch?: string;
  /** More pitch after it, on the landing page only (blank lines separate paragraphs) */
  landingOnlyPitch?: string;
  /** The lead magnet's sign-up button wording; the form says "See my design" without it */
  submitButton?: string;
  /** An image uploaded in the editor (`<own host>/i/…`): the landing page's cover, and the link-preview image */
  image?: string;
  /** A caption or attribution shown under the image */
  imageCaption?: string;
}

const METADATA_KEYS = ['landingPitch', 'landingOnlyPitch', 'submitButton', 'image', 'imageCaption'] as const;

/** Saving a lead magnet whose image isn't one uploaded in the editor (the page could not show it). */
export const LEAD_MAGNET_IMAGE_ERROR = 'The image must be one uploaded in the editor.';

/** Only the known keys, as trimmed non-empty strings; {} for anything else. */
export function cleanLeadMagnetMetadata(value: unknown): LeadMagnetMetadata {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean: LeadMagnetMetadata = {};
  for (const key of METADATA_KEYS) {
    const v = (value as Record<string, unknown>)[key];
    if (typeof v === 'string' && v.trim()) clean[key] = v.trim();
  }
  return clean;
}
