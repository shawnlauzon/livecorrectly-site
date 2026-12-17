'use client';

import { Analytics } from '@vercel/analytics/next';
import { isExcludedFromAnalytics } from '@/lib/analytics-exclusion';

/** Vercel Web Analytics, without the admin, preview views or non-live hosts. */
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => (isExcludedFromAnalytics() ? null : event)} />;
}
