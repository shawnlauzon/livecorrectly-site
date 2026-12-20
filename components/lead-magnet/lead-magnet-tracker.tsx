'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';

/**
 * Fires `lead_magnet_view` once when a known reader's lead magnet renders:
 * `source` says whether they came by the emailed link or a remembered browser.
 */
export default function LeadMagnetTracker({ page, fromLink }: { page: string; fromLink: boolean }) {
  useEffect(() => {
    track('lead_magnet_view', { page, source: fromLink ? 'email_link' : 'remembered' });
  }, [page, fromLink]);

  return null;
}
