'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';

interface WelcomeTrackerProps {
  step: number;
  /** True when the reader sees their own email; false for the locked view. */
  personalized: boolean;
}

export default function WelcomeTracker({ step, personalized }: WelcomeTrackerProps) {
  useEffect(() => {
    track('welcome_view', { step, personalized });
  }, [step, personalized]);

  return null;
}
