import Image from 'next/image';
import ChartForm from '@/components/chart-form';
import ChartLinkRequest from '@/components/chart-link-request';
import { LEAD_MAGNET_COPY } from '@/app/(public)/[leadMagnet]/copy';
import issueStyles from '@/app/(public)/newsletter/[slug]/page.module.css';
import styles from '@/app/(public)/[leadMagnet]/page.module.css';

/** Paragraphs of a landing pitch: blank lines separate them. */
export function pitchParagraphs(pitch: string): string[] {
  return pitch
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * A lead magnet as an unknown visitor sees it: the title, its landing pitch
 * (with its image under the title, beside the pitch, when it has one), the sign-up form
 * and "Already signed up?".
 */
export default function LeadMagnetLanding({
  slug,
  title,
  landingPitch,
  submitButton,
  image,
  imageCaption,
}: {
  slug: string;
  title: string;
  landingPitch: string;
  /** The form's button wording ("See my design" when unset) */
  submitButton?: string;
  /** An image uploaded in the editor (the page checks it is one) */
  image?: string;
  /** Caption or attribution under the image */
  imageCaption?: string;
}) {
  return (
    <main className={issueStyles.page}>
      <div className={image ? styles.introWithCover : undefined}>
        <h1 className={`${issueStyles.h1} ${styles.introTitle}`}>{title}</h1>
        <div className={`${styles.pitch} ${styles.introText}`}>
          {pitchParagraphs(landingPitch).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {image && (
          <figure className={styles.cover}>
            <div className={styles.coverFrame}>
              {/* The real size is the image's own: these only reserve the space until it loads */}
              <Image
                className={styles.coverImg}
                src={image}
                alt=""
                width={480}
                height={600}
                sizes="(min-width: 720px) 15rem, 16rem"
                priority
              />
            </div>
            {imageCaption && <figcaption className={styles.coverCaption}>{imageCaption}</figcaption>}
          </figure>
        )}
      </div>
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
