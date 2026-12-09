import { deleteNewsletterSegment } from '@/lib/db';
import type { NewsletterSegment } from '@/lib/db';
import { getResendClient } from '@/lib/resend/contacts';

/**
 * Add each email to a Resend segment. Returns how many adds succeeded;
 * failures are logged and skipped (e.g. the contact doesn't exist in Resend).
 */
export async function addEmailsToSegment(
  resendSegmentId: string,
  emails: string[],
  onProgress?: (current: number, total: number) => void,
): Promise<number> {
  const client = getResendClient();
  let added = 0;
  for (let i = 0; i < emails.length; i++) {
    onProgress?.(i + 1, emails.length);
    const { error } = await client.contacts.segments.add({
      email: emails[i],
      segmentId: resendSegmentId,
    });
    if (error) {
      console.warn(`[segments] Failed to add ${emails[i]} to segment ${resendSegmentId}:`, error);
      continue;
    }
    added++;
  }
  return added;
}

/** A contact in a Resend segment. */
export interface SegmentContact {
  email: string;
  firstName: string;
  lastName: string | null;
}

/**
 * List the contacts in a Resend segment who can receive a broadcast, following
 * pagination (Resend returns at most 100 contacts per page). Throws if Resend
 * reports an error.
 *
 * Unsubscribing, bouncing or being suppressed doesn't take anyone out of a
 * segment; it marks the contact unsubscribed, and broadcasts skip them. They
 * are left out here, so the list matches who the segment actually reaches.
 */
export async function listSegmentContacts(resendSegmentId: string): Promise<SegmentContact[]> {
  const client = getResendClient();
  const contacts: SegmentContact[] = [];
  let after: string | undefined;
  for (;;) {
    const { data, error } = await client.contacts.list({
      segmentId: resendSegmentId,
      limit: 100,
      ...(after && { after }),
    });
    if (error || !data) {
      throw new Error(`Failed to list contacts in segment ${resendSegmentId}: ${JSON.stringify(error)}`);
    }
    for (const c of data.data ?? []) {
      if (c.unsubscribed) continue;
      contacts.push({ email: c.email ?? '', firstName: c.first_name ?? '', lastName: c.last_name ?? null });
    }
    const last = data.data?.at(-1);
    if (!data.has_more || !last) return contacts;
    after = last.id;
  }
}

/**
 * Remove a persistent audience segment from Resend and the database.
 * A Resend failure (e.g. already deleted) is logged but doesn't block the DB delete.
 */
export async function removeNewsletterSegment(segment: NewsletterSegment): Promise<void> {
  const client = getResendClient();
  const { error } = await client.segments.remove(segment.resendSegmentId);
  if (error) {
    console.warn(`[segments] Failed to delete Resend segment ${segment.resendSegmentId}:`, error);
  }
  await deleteNewsletterSegment(segment.id);
  console.log(
    `[segments] Deleted audience segment "${segment.name}" (DB: ${segment.id}, Resend: ${segment.resendSegmentId})`,
  );
}

/** Name prefix of the temporary segment a one-off sent to everyone goes to. */
export const EVERYONE_SEGMENT_PREFIX = 'everyone_';

/**
 * Remove the temporary Resend segment of a send to everyone, freeing its place
 * in Resend's segment limit. Returns whether Resend removed it.
 */
export async function removeEveryoneSegment(resendSegmentId: string): Promise<boolean> {
  const { error } = await getResendClient().segments.remove(resendSegmentId);
  if (error) {
    console.error(`[segments] Failed to delete temporary everyone segment ${resendSegmentId}:`, error);
    return false;
  }
  console.log(`[segments] Deleted temporary everyone segment ${resendSegmentId}`);
  return true;
}
