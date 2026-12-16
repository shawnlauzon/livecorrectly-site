import * as React from 'react';
import { EMAIL_COLORS } from '../../lib/email/colors';
import { CONTACT_EMAIL } from '../../lib/site-url';

const LINK_STYLE = { color: EMAIL_COLORS.action, textDecoration: 'underline' };

/** An inline link in a welcome email's body, styled like the guide offer link. */
export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    // A plain <a>: react-email's Link adds target="_blank", which would open
    // the next welcome page in a new tab.
    <a href={href} style={LINK_STYLE}>
      {children}
    </a>
  );
}

/**
 * "Email me": the web version of "hit reply". A welcome email read on the web
 * has nothing to reply to, so it opens an email to Shawn instead.
 */
export function EmailMeLink() {
  return <InlineLink href={`mailto:${CONTACT_EMAIL}`}>Email me</InlineLink>;
}
