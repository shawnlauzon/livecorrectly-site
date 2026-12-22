/** Slugify text into a URL-safe slug: lowercase letters, digits and single hyphens. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]*>/g, '')            // strip HTML tags
    .replace(/[^a-z0-9 -]/g, '')       // strip non-alphanumeric except spaces/hyphens
    .replace(/\s+/g, '-')              // spaces → hyphens
    .replace(/-+/g, '-')               // collapse consecutive hyphens
    .replace(/^-|-$/g, '');            // trim leading/trailing hyphens
}

/**
 * An issue's slug made from its subject. Liquid tags and variables are left
 * out: a subject's `{{ first_name }}` is a different word for every reader.
 */
export function slugFromSubject(subject: string): string {
  return slugify(subject.replace(/\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g, ' '));
}
