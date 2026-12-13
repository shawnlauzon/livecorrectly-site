'use client';

import { track } from '@/lib/analytics';
import type { LandingPage } from '@/lib/attribution';
import { BACK_TO_FORM_LABEL } from '@/lib/landing/content';

/** The button at the bottom of a landing page: back up to the form. */
export default function BackToForm({ page }: { page: LandingPage }) {
  return (
    <a className="btn" href="#signup" onClick={() => track('back_to_form_click', { page })}>
      {BACK_TO_FORM_LABEL}
    </a>
  );
}
