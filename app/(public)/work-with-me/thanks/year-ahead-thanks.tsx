import SiteNav from "@/components/site-nav";
import SiteFooter from "@/components/site-footer";
import ChartForm from "@/components/chart-form";
import RememberSubscriber from "@/components/remember-subscriber";
import PurchaseReport from "@/components/purchase-report";
import TrackedLink from "@/components/tracked-link";
import type { Offer } from "@/lib/offers";
import type { YearAheadPurchase } from "@/lib/year-ahead";
import { YEAR_AHEAD_COPY } from "@/app/(public)/year-ahead/copy";
import styles from "./page.module.css";

/**
 * Thanks page for a Your year ahead order (the site's own checkout). `purchase`
 * is the order as read from Stripe (null when it couldn't be): the year-ahead booking link always shows, and the
 * Guided link too (first) when the add-on was bought. If Stripe can't be
 * reached, the year-ahead link shows with a line that Shawn will email.
 */
export default function YearAheadThanks({
  offer,
  guidedScheduleUrl,
  sessionId,
  purchase,
  subscriber,
  fromLink,
}: {
  offer: Offer & { scheduleUrl: string };
  guidedScheduleUrl: string | undefined;
  sessionId: string;
  purchase: YearAheadPurchase | null;
  subscriber: { id: string } | null;
  fromLink: boolean;
}) {
  const copy = YEAR_AHEAD_COPY.thanks;
  const confirmed = purchase?.paid ? purchase : null;
  const guidedUrl = confirmed?.guided ? guidedScheduleUrl : undefined;
  if (confirmed?.guided && !guidedScheduleUrl) {
    console.error(`[work-with-me/thanks] Session ${sessionId} has the Guided add-on but NEXT_PUBLIC_SCHEDULE_URL_GUIDED is unset`);
  }

  return (
    <>
      {fromLink && subscriber && <RememberSubscriber id={subscriber.id} />}
      {confirmed && confirmed.amountTotal !== null && (
        <PurchaseReport
          sessionId={sessionId}
          item={{ id: offer.id, name: offer.name, price: confirmed.amountTotal }}
          subscriberId={subscriber?.id}
          offerId={subscriber ? offer.id : undefined}
        />
      )}
      <SiteNav subscriberId={subscriber?.id} />
      <main className={styles.page}>
        <p className="eyebrow">Thank you</p>
        <h1 className={styles.h1}>{copy.heading}</h1>
        <p className={styles.lede}>{confirmed ? copy.lede : copy.willEmail}</p>
        {guidedUrl && <p className={styles.lede}>{copy.guidedFirst}</p>}
        <div className={styles.links}>
          {guidedUrl && (
            <TrackedLink
              href={guidedUrl}
              event="schedule_click"
              params={{ offer: "guided" }}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              {copy.pickGuided}
            </TrackedLink>
          )}
          <TrackedLink
            href={offer.scheduleUrl}
            event="schedule_click"
            params={{ offer: offer.id }}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            {guidedUrl ? copy.pickYear : copy.pick}
          </TrackedLink>
        </div>
        {/* The confirmation email carries only the year-ahead link */}
        {confirmed && subscriber && !guidedUrl && <p className={styles.note}>{copy.emailed}</p>}
        {!subscriber && (
          <>
            <h2 className={styles.h2}>{copy.detailsHeading}</h2>
            <p className={styles.lede}>{copy.detailsLede}</p>
            <ChartForm purchase={{ sessionId, offer: { id: offer.id, scheduleUrl: offer.scheduleUrl } }} />
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
