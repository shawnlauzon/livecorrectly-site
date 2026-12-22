import SiteNav from "@/components/site-nav";
import Hero from "@/components/hero";
import PullQuote from "@/components/pull-quote";
import HowItHelps from "@/components/how-it-helps";
import StarterOffer from "@/components/starter-offer";
import WorkWithMeTeaser from "@/components/work-with-me-teaser";
import Method from "@/components/method";
import Testimonial from "@/components/testimonial";
import About from "@/components/about";
import ClosingCta from "@/components/closing-cta";
import SiteFooter from "@/components/site-footer";
import SectionTracker from "@/components/section-tracker";
import { getRememberedSubscriberId } from "@/lib/subscriber-cookie-server";
import type { Metadata } from "next";
import { HOME_PREVIEW_TITLE, SITE_DESCRIPTION } from "@/lib/home-heading";

// The link preview's image shows the heading, so its title says something else
export const metadata: Metadata = {
  openGraph: { title: HOME_PREVIEW_TITLE, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: HOME_PREVIEW_TITLE, description: SITE_DESCRIPTION },
};

export default async function Home() {
  const subscriberId = await getRememberedSubscriberId();
  const subscriber = Boolean(subscriberId);

  return (
    <>
      <SiteNav />
      <main>
        <Hero subscriber={subscriber} />
        <hr className="rule" />
        <PullQuote />
        <hr className="rule" />
        <SectionTracker name="how_it_helps"><HowItHelps /></SectionTracker>
        <SectionTracker name="testimonial"><Testimonial /></SectionTracker>
        <SectionTracker name="starter_offer"><StarterOffer subscriberId={subscriberId} /></SectionTracker>
        <SectionTracker name="work_with_me_teaser"><WorkWithMeTeaser /></SectionTracker>
        <SectionTracker name="method"><Method /></SectionTracker>
        <SectionTracker name="about"><About /></SectionTracker>
        <SectionTracker name="closing_cta"><ClosingCta subscriber={subscriber} /></SectionTracker>
      </main>
      <SiteFooter />
    </>
  );
}
