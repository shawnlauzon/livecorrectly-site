'use client';

import { EmailNewsletter } from '@/components/admin/email-newsletter';
import issueStyles from '@/app/(public)/newsletter/[slug]/page.module.css';
import leadMagnetStyles from '@/app/(public)/[leadMagnet]/page.module.css';
import styles from './editor.module.css';

/**
 * The preview's rendered body. An issue is shown as the finished email (its
 * HTML carries the email's own frame). A lead magnet is a web page, so it gets
 * the web reading layout its page uses (lists indented, headings set).
 */
export function PreviewBody({ html, leadMagnet }: { html: string; leadMagnet: boolean }) {
  if (!leadMagnet) return <EmailNewsletter html={html} />;
  return (
    <div className={styles.webPreview} data-preview="web">
      <div className={`${issueStyles.body} ${leadMagnetStyles.leadMagnetBody}`} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
