import { getAdminPassword } from '@/lib/admin-client-auth';

/** A lead magnet the block can show: only one with an address has a page to link to. */
export interface PlaceableLeadMagnet {
  slug: string;
  title: string;
}

let leadMagnetsRequest: Promise<PlaceableLeadMagnet[]> | null = null;

/** The lead magnets with an address, loaded once per editor session. */
export function fetchPlaceableLeadMagnets(): Promise<PlaceableLeadMagnet[]> {
  if (!leadMagnetsRequest) {
    const pwd = getAdminPassword();
    leadMagnetsRequest = fetch('/api/admin/lead-magnets', {
      headers: pwd ? { Authorization: `Bearer ${pwd}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: { leadMagnets: { slug: string | null; title: string }[] }) =>
        data.leadMagnets
          .filter((lm): lm is PlaceableLeadMagnet => Boolean(lm.slug))
          .map(({ slug, title }) => ({ slug, title })),
      )
      .catch((err) => {
        // Let the next block that opens try again
        leadMagnetsRequest = null;
        throw err;
      });
  }
  return leadMagnetsRequest;
}
