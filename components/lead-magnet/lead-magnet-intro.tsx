import type { ReactNode } from 'react';
import Image from 'next/image';
import styles from '@/app/(public)/[leadMagnet]/page.module.css';

/** Paragraphs of a landing pitch: blank lines separate them. */
export function pitchParagraphs(pitch: string): string[] {
  return pitch
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * The top of a lead magnet, for visitors and readers alike: the heading (the
 * title, and a reader's name line), then the pitch, with the image
 * under the heading, beside the pitch, when there is one (between them at
 * full width on a phone), and its caption under it.
 */
export default function LeadMagnetIntro({
  heading,
  pitches,
  className,
  pitchClassName,
  image,
  imageCaption,
}: {
  heading: ReactNode;
  /** The pitch texts, in order; each is split into paragraphs */
  pitches: string[];
  /** Extra class for the whole intro (the reader's view: no room under the image, the body's heading gives it) */
  className?: string;
  /** Extra class for the pitch (the reader's view spaces it differently) */
  pitchClassName?: string;
  /** An image uploaded in the editor (the page checks it is one) */
  image?: string;
  /** Caption or attribution under the image */
  imageCaption?: string;
}) {
  return (
    <div className={[image ? styles.introWithCover : '', className].filter(Boolean).join(' ') || undefined}>
      <div className={styles.introTitle}>{heading}</div>
      <div className={[styles.pitch, styles.introText, pitchClassName].filter(Boolean).join(' ')}>
        {pitches.flatMap(pitchParagraphs).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {image && (
        <figure className={styles.cover}>
          {/* The real size is the image's own: these only reserve the space until it loads */}
          <Image
            className={styles.coverImg}
            src={image}
            alt=""
            width={480}
            height={600}
            sizes="(min-width: 720px) 15rem, 100vw"
            priority
          />
          {imageCaption && <figcaption className={styles.coverCaption}>{imageCaption}</figcaption>}
        </figure>
      )}
    </div>
  );
}
