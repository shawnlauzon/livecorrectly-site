'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';

/**
 * Records that a step of the Your year ahead funnel was seen (GA4
 * `year_ahead_step`), so drop-off shows: offer → add_on → begin_checkout → purchase.
 */
export default function FunnelStep({ step }: { step: 'offer' | 'add_on' }) {
  useEffect(() => {
    track('year_ahead_step', { step });
  }, [step]);
  return null;
}
