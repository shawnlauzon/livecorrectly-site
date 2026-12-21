import Link from 'next/link';
import NotYouLink from '@/components/not-you-link';
import LightboxLinks from '@/components/lightbox-links';
import RememberSubscriber from '@/components/remember-subscriber';
import LeadMagnetTracker from './lead-magnet-tracker';
import { ownHosts } from '@/lib/newsletter/issue-link';
import { LEAD_MAGNET_COPY } from '@/app/(public)/[leadMagnet]/copy';
import LeadMagnetIntro from './lead-magnet-intro';
import issueStyles from '@/app/(public)/newsletter/[slug]/page.module.css';
import styles from '@/app/(public)/[leadMagnet]/page.module.css';

/**
 * A lead magnet as a known reader sees it: the title, their name, the
 * pitch (not the landing page's own; with the image beside it, as on the
 * landing view), the body
 * (already rendered for them) in the newsletter's reading layout, and a link
 * to their design. No P.S., share line or library block.
 */
export default function LeadMagnetView({
  slug,
  title,
  name,
  landingPitch,
  bodyHtml,
  subscriberId,
  fromLink,
  image,
  imageCaption,
}: {
  slug: string;
  title: string;
  name: string;
  landingPitch: string;
  bodyHtml: string;
  subscriberId: string;
  /** Arrived by an emailed `?s=` link: remember the browser from now on */
  fromLink: boolean;
  /** An image uploaded in the editor (the page checks it is one) */
  image?: string;
  imageCaption?: string;
}) {
  return (
    <main className={`${issueStyles.page} ${styles.leadMagnetPage}`}>
      <LeadMagnetTracker page={slug} fromLink={fromLink} />
      {/* Links to uploaded images open in a lightbox. No issue number: a lead
          magnet's would mix into the per-issue lightbox_open reports. */}
      <LightboxLinks imageHosts={[...ownHosts()]} analytics={{ slug }}>
        <article>
          <LeadMagnetIntro
            heading={
              <>
                <h1 className={issueStyles.h1}>{title}</h1>
                <p className={issueStyles.builtFor}>
                  {LEAD_MAGNET_COPY.nameLine(name)} <NotYouLink className={styles.notYou} />
                </p>
              </>
            }
            pitches={[landingPitch]}
            className={styles.readerIntro}
            pitchClassName={styles.readerPitch}
            image={image}
            imageCaption={imageCaption}
          />
          <div className={`${issueStyles.body} ${styles.leadMagnetBody}`} dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        </article>
      </LightboxLinks>
      <p className={styles.designLink}>
        <Link href={`/see-your-design/${subscriberId}`}>{LEAD_MAGNET_COPY.designLink}</Link>
      </p>
      {fromLink && <RememberSubscriber id={subscriberId} />}
    </main>
  );
}
