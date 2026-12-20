/**
 * Where a signup came from. The landing pages (/work, /design) and lead
 * magnets (/<slug>) read the UTM values from their address at submit time;
 * POST /api/subscribers runs every value through here again, because it never
 * trusts the client.
 */

export type LandingPage = 'work' | 'design';

export function isLandingPage(v: unknown): v is LandingPage {
  return v === 'work' || v === 'design';
}

const UTM_VALUE = /^[a-z0-9._-]{1,100}$/;

/** Trimmed, lowercased value, or null when it isn't a plain short token. */
export function cleanUtmValue(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const cleaned = v.trim().toLowerCase();
  return UTM_VALUE.test(cleaned) ? cleaned : null;
}

export interface Attribution {
  utm_source: string;
  utm_medium: string | null;
  utm_campaign: string | null;
}

/** Signups with no source are recorded as `direct`. */
export const DIRECT = 'direct';

/** `?src=` is a short alias for `utm_source`; `utm_source` wins when both are set. */
export function attributionFromSearch(search: string): Attribution {
  const params = new URLSearchParams(search);
  return {
    utm_source:
      cleanUtmValue(params.get('utm_source')) ?? cleanUtmValue(params.get('src')) ?? DIRECT,
    utm_medium: cleanUtmValue(params.get('utm_medium')),
    utm_campaign: cleanUtmValue(params.get('utm_campaign')),
  };
}

/** Shape of a lead magnet's slug, which is also its address (/<slug>). */
const PAGE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface SignupFields extends Attribution {
  /**
   * A landing page (`work`, `design`) or a lead magnet's slug. Only shaped like
   * a slug here: POST /api/subscribers checks a lead magnet exists, and sets
   * this to null (keeping the rest) when none does.
   */
  page: string | null;
  austin_local: boolean;
}

/**
 * The `signup` part of a signup request, or null when it isn't from a landing
 * page or something shaped like a lead magnet's slug.
 */
export function signupFieldsFromBody(raw: unknown): SignupFields | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const body = raw as Record<string, unknown>;
  if (!isLandingPage(body.page) && !(typeof body.page === 'string' && PAGE_SLUG.test(body.page))) {
    return null;
  }
  return {
    page: body.page,
    utm_source: cleanUtmValue(body.utm_source) ?? DIRECT,
    utm_medium: cleanUtmValue(body.utm_medium),
    utm_campaign: cleanUtmValue(body.utm_campaign),
    austin_local: body.austin_local === true,
  };
}
