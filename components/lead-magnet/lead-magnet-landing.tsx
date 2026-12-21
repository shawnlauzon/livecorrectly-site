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
 * A lead magnet as an unknown visitor sees it: the title, its landing pitch,
 * the sign-up form and "Already signed up?".
 */
export default function LeadMagnetLanding({
  slug,
  title,
  landingPitch,
  submitButton,
}: {
  slug: string;
  title: string;
  landingPitch: string;
  /** The form's button wording ("See my design" when unset) */
  submitButton?: string;
}) {
  return (
    <main className={issueStyles.page}>
      <h1 className={issueStyles.h1}>{title}</h1>
      <div className={styles.pitch}>
        {pitchParagraphs(landingPitch).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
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
