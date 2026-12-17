import { isExcludedFromAnalytics } from "@/lib/analytics-exclusion";

/**
 * Shared GA4 event helper — safe to call even if gtag isn't loaded. Sends
 * nothing for the admin, preview views or non-live hosts (isExcludedFromAnalytics).
 */
export function track(name: string, params?: Record<string, unknown>) {
  try {
    const w = window as Window & {
      gtag?: (...args: unknown[]) => void;
      DEBUG_ANALYTICS?: boolean;
    };
    const excluded = isExcludedFromAnalytics();
    if (w.DEBUG_ANALYTICS) console.log(excluded ? "[track] (not sent)" : "[track]", name, params ?? {});
    if (excluded) return;
    if (typeof w.gtag === "function") w.gtag("event", name, params ?? {});
  } catch {
    // Analytics should never break the UI
  }
}
