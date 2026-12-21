import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteNav from "@/components/site-nav";
import SiteFooter from "@/components/site-footer";
import ChartForm from "@/components/chart-form";
import RememberSubscriber from "@/components/remember-subscriber";
import PurchaseReport from "@/components/purchase-report";
import TrackedLink from "@/components/tracked-link";
import { getSubscriberById, getSubscriberByEmailIgnoreCase } from "@/lib/db";
import { getCheckout } from "@/lib/stripe";
import { findOffer, isCheckoutSessionId, isPayFirst } from "@/lib/offers";
import { YEAR_AHEAD_OFFER_ID, getYearAheadPurchase } from "@/lib/year-ahead";
import YearAheadThanks from "./year-ahead-thanks";
import { isSubscriberId } from "@/lib/subscriber-cookie";
import { getRememberedSubscriberId } from "@/lib/subscriber-cookie-server";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Thank you — Live Correctly",
  robots: { index: false },
};

/**
 * Where Stripe sends people after they pay for a pay-first offer
 * (redirect set on the Payment Link:
 * /work-with-me/thanks?offer=<id>&session_id={CHECKOUT_SESSION_ID}).
 * Known subscriber (an email link or the remembered browser): they pick a time
 * on the offer's unpaid Google Calendar schedule. The email typed at checkout
 * already on file: they're told to check it (the confirmation carries the
 * schedule link). Anyone else gives birth details first (the guide needs them).
 * Your year ahead (the site's own checkout) is handled by YearAheadThanks.
 */
export default async function OfferThanksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const param = typeof params.offer === "string" ? params.offer : undefined;
  const offer = param ? findOffer(param) : undefined;
  const sessionId = isCheckoutSessionId(params.session_id) ? params.session_id : null;
  const scheduleUrl = offer && isPayFirst(offer) ? offer.scheduleUrl : undefined;

  if (offer?.id === YEAR_AHEAD_OFFER_ID && offer.scheduleUrl) {
    if (!sessionId) redirect("/work-with-me");
    const fromParam = isSubscriberId(params.s) ? await getSubscriberById(params.s) : null;
    const rememberedId = fromParam ? null : await getRememberedSubscriberId();
    const known = fromParam ?? (rememberedId ? await getSubscriberById(rememberedId) : null);
    return (
      <YearAheadThanks
        offer={{ ...offer, scheduleUrl: offer.scheduleUrl }}
        guidedScheduleUrl={findOffer("guided")?.scheduleUrl}
        sessionId={sessionId}
        purchase={await getYearAheadPurchase(sessionId)}
        subscriber={known}
        fromLink={Boolean(fromParam)}
      />
    );
  }

  if (!offer || !scheduleUrl) {
    // Without a paid session this is just a stray visit. With one, someone paid:
    // never bounce them away, and leave a signal for Shawn.
    if (!sessionId) redirect("/work-with-me");
    console.error(
      `[work-with-me/thanks] Paid session ${sessionId} has no pay-first offer "${param}": check the Stripe redirect URL and NEXT_PUBLIC_*_GUIDED env vars`,
    );
    return (
      <>
        <SiteNav />
        <main className={styles.page}>
          <p className="eyebrow">Thank you</p>
          <h1 className={styles.h1}>Thank you for your payment.</h1>
          <p className={styles.lede}>
            I&rsquo;ll email you about next steps, including a link to pick a time for our
            conversation.
          </p>
        </main>
        <SiteFooter />
      </>
    );
  }

  // An email link's ?s= wins (checked against the database); then the remember-me cookie.
  const subscriberParam = isSubscriberId(params.s) ? params.s : null;
  const fromLink = subscriberParam ? await getSubscriberById(subscriberParam) : null;
  const rememberedId = fromLink ? null : await getRememberedSubscriberId();
  const subscriber = fromLink ?? (rememberedId ? await getSubscriberById(rememberedId) : null);
  const checkout = sessionId ? await getCheckout(sessionId) : null;
  // What Stripe charged, not the list price: a 100%-off code (e.g. Soulpreneurs
  // guest hosts) is a $0 purchase
  const amountPaid = checkout?.amount ?? null;
  // On a browser that doesn't know them, the email typed at checkout may
  // already have birth details on file: they aren't asked again. Typing an email
  // proves nothing, so the page shows nothing of theirs (no schedule link, no
  // id); the confirmation with the schedule link goes to that inbox.
  const checkoutEmail = !subscriber && checkout?.email ? checkout.email : null;
  const onFile = checkoutEmail ? Boolean(await getSubscriberByEmailIgnoreCase(checkoutEmail)) : false;

  return (
    <>
      {fromLink && <RememberSubscriber id={fromLink.id} />}
      {sessionId && (
        <PurchaseReport
          sessionId={sessionId}
          item={{ id: offer.id, name: offer.name, price: amountPaid }}
          subscriberId={subscriber?.id}
          {...(onFile && checkoutEmail && { email: checkoutEmail })}
          offerId={subscriber || onFile ? offer.id : undefined}
        />
      )}
      <SiteNav subscriberId={subscriber?.id} />
      <main className={styles.page}>
        <p className="eyebrow">Thank you</p>
        {onFile ? (
          // NEW COPY
          <>
            <h1 className={styles.h1}>Check your email.</h1>
            <p className={styles.lede}>
              I&rsquo;ve emailed you a link to pick a time for our conversation. Your
              personalized guide will be in your inbox within 24 hours.
            </p>
          </>
        ) : subscriber ? (
          <>
            <h1 className={styles.h1}>Now pick a time for our conversation.</h1>
            <p className={styles.lede}>
              Your personalized guide will be in your inbox within 24 hours. Book our
              conversation whenever it suits you.
            </p>
            <TrackedLink
              href={scheduleUrl}
              event="schedule_click"
              params={{ offer: offer.id }}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              Pick your time
            </TrackedLink>
            {/* The link email goes out with the purchase report, which needs a session. */}
            {sessionId && (
              <p className={styles.note}>
                I&rsquo;ve also emailed you this link, so you can book later.
              </p>
            )}
          </>
        ) : (
          <>
            <h1 className={styles.h1}>One more step.</h1>
            <p className={styles.lede}>
              To write your personalized guide, I need your birth details. Then you can pick a
              time for our conversation.
            </p>
            <ChartForm purchase={{ sessionId, offer: { id: offer.id, scheduleUrl } }} />
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
