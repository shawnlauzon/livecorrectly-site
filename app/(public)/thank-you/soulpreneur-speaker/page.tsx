import type { Metadata } from 'next';
import SiteNav from '@/components/site-nav';
import SiteFooter from '@/components/site-footer';
import SpeakerThanks from './speaker-thanks';

export const metadata: Metadata = {
  title: 'Thank you, guest host — Austin Soulpreneurs × Live Correctly',
  // Only for the guest hosts Shawn sends here
  robots: { index: false, follow: false },
};

export default function SoulpreneurSpeakerPage() {
  return (
    <>
      <SiteNav />
      <SpeakerThanks />
      <SiteFooter />
    </>
  );
}
