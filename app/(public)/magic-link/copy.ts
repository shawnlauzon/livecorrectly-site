// A plain module, not 'use client': the server page reads it too.
/** Wording on the magic-link page. NEW COPY: draft for Shawn's approval. */
export const MAGIC_LINK_COPY = {
  heading: 'Get back to your design',
  intro: 'Enter the email you signed up with, and I’ll email you a link to your design.',
  /** Opened from a page that sends people here (`?for=`): the link back to it */
  introFor: (title: string) => `Enter the email you signed up with, and I’ll email you a link back to ${title}.`,
};
