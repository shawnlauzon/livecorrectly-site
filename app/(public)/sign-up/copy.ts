// A plain module, not 'use client': the server page reads it too.
/** Wording on the sign-up page. NEW COPY: draft for Shawn's approval. */
export const SIGN_UP_COPY = {
  heading: 'Sign up',
  intro: 'Your birth details let me work out your design. Once you’re signed up, you’ll see your design.',
  /** Opened from a page that sends people here (`?for=`), which they return to */
  introFor: (title: string) =>
    `Your birth details let me work out your design. Once you’re signed up, I’ll take you back to ${title}.`,
};
