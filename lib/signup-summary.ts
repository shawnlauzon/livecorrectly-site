import type { Subscriber } from '@/lib/types/subscriber';

type SignupColumns = Pick<Subscriber, 'utm_source' | 'utm_medium' | 'utm_campaign' | 'page' | 'austin_local'>;

/** One line for the admin detail view: where the subscriber came from. "—" = unknown. */
export function signupSummary(s: SignupColumns): string {
  const cameFrom = [s.utm_source, s.utm_medium, s.utm_campaign].filter(Boolean).join(' / ') || '—';
  const austin = s.austin_local === null ? '—' : s.austin_local ? 'Yes' : 'No';
  return `Came from: ${cameFrom} · Page: ${s.page ?? '—'} · Austin: ${austin}`;
}
