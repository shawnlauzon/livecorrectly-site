import type { Subscriber } from '@/lib/types/subscriber';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { buildContactPropertyValues } from '@/lib/newsletter/resolve';

/**
 * Compute all expected contact property values for a subscriber.
 *
 * Returns the flat key→value map that should be in Resend (and in
 * contact_sync_state). Includes: firstName, lastName, neon_id,
 * and the chart properties.
 */
export function computeExpectedContactValues(
  subscriber: Subscriber,
): Record<string, string> {
  const values: Record<string, string> = {
    first_name: subscriber.first_name,
    last_name: subscriber.last_name ?? '',
    neon_id: subscriber.id,
  };

  // Chart-derived properties (from the contact-properties registry)
  if (subscriber.chart?.chart) {
    const chart = parseChartRecordForEmail(subscriber.chart);
    Object.assign(values, buildContactPropertyValues(chart));
  }

  return values;
}
