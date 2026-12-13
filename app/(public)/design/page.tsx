import LandingPage from '@/components/landing/landing-page';
import { getNewsletterPublication } from '@/lib/db';
import { weekdayName } from '@/lib/newsletter/cadence';
import { LANDING, landingMetadata } from '@/lib/landing/content';

export const metadata = landingMetadata('design');

// Re-read the newsletter send day from the DB at most hourly
export const revalidate = 3600;

export default async function Page() {
  const publication = await getNewsletterPublication(1);
  const sendDay =
    publication?.sendWeekday != null ? weekdayName(publication.sendWeekday) : null;
  return <LandingPage content={LANDING.design} sendDay={sendDay} />;
}
