import { SpeedInsights } from "@vercel/speed-insights/next";
import Script from "next/script";
import CookieBanner from "@/components/cookie-banner";
import { CONSENT_STORAGE_KEY } from "@/lib/consent";
import SiteAnalytics from "@/components/site-analytics";
import { ANALYTICS_EXCLUSION_SCRIPT } from "@/lib/analytics-exclusion";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      {children}
      <SiteAnalytics />
      <SpeedInsights />
      {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
        <>
          <Script id="ga4-consent-default" strategy="beforeInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('consent', 'default', {
                analytics_storage: 'denied',
                ad_storage: 'denied',
                ad_personalization: 'denied',
                ad_user_data: 'denied',
              });
            `}
          </Script>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              gtag('js', new Date());
              // No page views from the admin, preview views or non-live hosts
              if (!${ANALYTICS_EXCLUSION_SCRIPT}) {
                gtag('config', '${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}');
              }

              if (localStorage.getItem('${CONSENT_STORAGE_KEY}') === 'granted') {
                gtag('consent', 'update', { analytics_storage: 'granted' });
              }
            `}
          </Script>
        </>
      )}
      <CookieBanner />
    </>
  );
}
