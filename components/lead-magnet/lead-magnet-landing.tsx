import LeadMagnetIntro from './lead-magnet-intro';
import ChartForm from '@/components/chart-form';
import ChartLinkRequest from '@/components/chart-link-request';
import { LEAD_MAGNET_COPY } from '@/app/(public)/[leadMagnet]/copy';
import issueStyles from '@/app/(public)/newsletter/[slug]/page.module.css';
import styles from '@/app/(public)/[leadMagnet]/page.module.css';

/**
 * A lead magnet as an unknown visitor sees it: the title, its pitch and then
 * the landing page's own pitch
 * (with its image under the title, beside the pitch, when it has one), the sign-up form
 * and "Already signed up?".
 */
export default function LeadMagnetLanding({
  slug,
  title,
  landingPitch,
  landingOnlyPitch,
  submitButton,
  image,
  imageCaption,
}: {
  slug: string;
  title: string;
  landingPitch: string;
  /** More pitch, after it: the landing page's own */
  landingOnlyPitch?: string;
  /** The form's button wording ("See my design" when unset) */
  submitButton?: string;
  /** An image uploaded in the editor (the page checks it is one) */
  image?: string;
  /** Caption or attribution under the image */
  imageCaption?: string;
}) {
  return (
    <main className={`${issueStyles.page} ${styles.leadMagnetPage}`}>
      <LeadMagnetIntro
        heading={<h1 className={issueStyles.h1}>{title}</h1>}
        pitches={[landingPitch, landingOnlyPitch ?? '']}
        image={image}
        imageCaption={imageCaption}
      />
      <ChartForm leadMagnet={{ slug, title, submitButton }} id="signup" />
      {/* div, not p: ChartLinkRequest opens a <form>, which can't sit inside a <p> */}
      <div className={styles.alreadySignedUp}>
        <ChartLinkRequest
          location="lead_magnet"
          prompt={LEAD_MAGNET_COPY.alreadySignedUp}
          leadMagnetSlug={slug}
          alwaysOpen
        />
      </div>
    </main>
  );
}
