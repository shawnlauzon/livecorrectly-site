/**
 * The editor preview's list of readers: by first name, then last name,
 * ignoring case and accents ("Émile" sorts with the Es).
 */
const collator = new Intl.Collator('en', { sensitivity: 'base' });

export function byFirstName(
  a: { first_name: string | null; last_name: string | null },
  b: { first_name: string | null; last_name: string | null },
): number {
  return collator.compare(a.first_name ?? '', b.first_name ?? '')
    || collator.compare(a.last_name ?? '', b.last_name ?? '');
}
