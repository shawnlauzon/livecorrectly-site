import { parseChartRecordForEmail, type EmailChartData } from '@/lib/hd-chart/parse-for-email';
import type { Subscriber } from '@/lib/types/subscriber';

/** Someone a lead magnet can be personalized for. */
export interface LeadMagnetReader {
  subscriber: Subscriber;
  chart: EmailChartData;
  /** `first last`, or the first name alone. */
  name: string;
  /** True when they arrived by a `?s=` link (the email reached them). */
  fromLink: boolean;
}

/**
 * Decide who is reading a lead magnet. The link id (already checked with
 * `isSubscriberId`) wins over the remembered browser. Null means show the
 * landing view: no id, unknown subscriber, no chart (or one that can't be
 * read), or a remembered browser whose email bounced or complained. From a
 * link those statuses still count: the email arrived.
 */
export async function resolveLeadMagnetReader(
  input: { linkId: string | null; rememberedId: string | null },
  getSubscriber: (id: string) => Promise<Subscriber | null>,
): Promise<LeadMagnetReader | null> {
  const fromLink = input.linkId !== null;
  const id = input.linkId ?? input.rememberedId;
  if (!id) return null;

  const subscriber = await getSubscriber(id);
  if (!subscriber || !subscriber.chart) return null;
  if (!fromLink && (subscriber.email_status === 'bounced' || subscriber.email_status === 'complained')) {
    return null;
  }

  let chart: EmailChartData;
  try {
    chart = parseChartRecordForEmail(subscriber.chart);
  } catch (error) {
    // A stored chart the parser can't read (a malformed or old-shape row) is
    // one reader's bad data: the page shows them the landing view rather than
    // crashing, and the error is logged so the row can be fixed.
    console.error(`Lead magnet: could not read the stored chart of subscriber ${subscriber.id}:`, error);
    return null;
  }

  const name = subscriber.last_name ? `${subscriber.first_name} ${subscriber.last_name}` : subscriber.first_name;
  return { subscriber, chart, name, fromLink };
}
