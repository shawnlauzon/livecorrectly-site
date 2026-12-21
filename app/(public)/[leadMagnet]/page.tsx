import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import LeadMagnetView from '@/components/lead-magnet/lead-magnet-view';
import LeadMagnetLanding from '@/components/lead-magnet/lead-magnet-landing';
import { getLeadMagnetBySlug, getLeadMagnetByOldSlug, getSubscriberById } from '@/lib/db';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import { resolveLeadMagnetReader } from '@/lib/newsletter/lead-magnet-reader';
import { renderIssueBodyForWeb } from '@/lib/newsletter/web';
import { carryQuery } from '@/lib/newsletter/issue-link';
import { leadMagnetImage } from '@/lib/newsletter/lead-magnet-image';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';
import { PRODUCTION_URL } from '@/lib/site-url';
import { OG_SIZE } from '@/lib/og-image';

// Reads cookies, and an edit to a lead magnet must show at once
export const dynamic = 'force-dynamic';

type Query = Record<string, string | string[] | undefined>;

interface Props {
  params: Promise<{ leadMagnet: string }>;
  searchParams: Promise<Query>;
}

/**
 * The lead magnet at this address. A renamed one's old address redirects to
 * the current one, keeping the whole query (an email link's `?s=` and UTMs);
 * anything else at the top level is not found. The redirect is temporary
 * (307): a lead magnet may be renamed back to an old slug, and a cached
 * permanent redirect would then loop.
 */
async function findLeadMagnet(slug: string, query: Query): Promise<RawNewsletterIssue & { slug: string }> {
  const leadMagnet = await getLeadMagnetBySlug(slug);
  if (leadMagnet) return { ...leadMagnet, slug };
  const renamed = await getLeadMagnetByOldSlug(slug);
  if (renamed?.slug) redirect(`/${renamed.slug}${carryQuery(query)}`);
  notFound();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { leadMagnet: slug } = await params;
  const leadMagnet = await findLeadMagnet(slug, await searchParams);
  const url = `${PRODUCTION_URL}/${leadMagnet.slug}`;
  // The preview image names the reader of a personal link (?s=); a file-based
  // opengraph-image never sees the query, so the image is a route of its own
  const query = await searchParams;
  const s = isSubscriberId(query.s) ? `?s=${query.s}` : '';
  const images = [{ url: `/api/lead-magnet-image/${leadMagnet.slug}${s}`, ...OG_SIZE }];
  return {
    title: `${leadMagnet.subject} — Live Correctly`,
    description: leadMagnet.description,
    alternates: { canonical: url },
    // The landing pages' pattern (lib/landing/content.ts); the image is opengraph-image.tsx
    openGraph: { title: leadMagnet.subject, description: leadMagnet.description, url, images },
    twitter: { card: 'summary_large_image', title: leadMagnet.subject, description: leadMagnet.description, images },
  };
}

export default async function LeadMagnetPage({ params, searchParams }: Props) {
  const { leadMagnet: slug } = await params;
  const query = await searchParams;
  const leadMagnet = await findLeadMagnet(slug, query);

  const linkId = isSubscriberId(query.s) ? query.s : null;
  const reader = await resolveLeadMagnetReader(
    { linkId, rememberedId: await getRememberedSubscriberId() },
    getSubscriberById,
  );

  if (!reader) {
    return (
      <>
        <SiteNav variant="logo" />
        <LeadMagnetLanding
          slug={leadMagnet.slug}
          title={leadMagnet.subject}
          landingPitch={leadMagnet.metadata.landingPitch ?? ''}
          landingOnlyPitch={leadMagnet.metadata.landingOnlyPitch}
          submitButton={leadMagnet.metadata.submitButton}
          image={leadMagnetImage(leadMagnet.metadata.image)}
          imageCaption={leadMagnet.metadata.imageCaption}
        />
        <SiteFooter />
      </>
    );
  }

  const { subscriber } = reader;
  const bodyHtml = await renderIssueBodyForWeb(leadMagnet, {
    chart: reader.chart,
    subscriberId: subscriber.id,
    firstName: subscriber.first_name,
    lastName: subscriber.last_name ?? undefined,
  });

  return (
    <>
      <SiteNav subscriberId={subscriber.id} />
      <LeadMagnetView
        slug={leadMagnet.slug}
        title={leadMagnet.subject}
        name={reader.name}
        landingPitch={leadMagnet.metadata.landingPitch ?? ''}
        bodyHtml={bodyHtml}
        subscriberId={subscriber.id}
        fromLink={reader.fromLink}
        image={leadMagnetImage(leadMagnet.metadata.image)}
        imageCaption={leadMagnet.metadata.imageCaption}
      />
      <SiteFooter />
    </>
  );
}
