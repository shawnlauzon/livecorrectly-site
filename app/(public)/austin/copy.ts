// A plain module, not 'use client': the server page reads it too (a client
// module's exports aren't values on the server).
/** Wording on the Austin page (draft for Shawn's approval). */
export const AUSTIN_COPY = {
  heading: 'Are you in or near Austin?',
  intro: 'I host Austin Soulpreneurs, a local event here in Austin. Let me know if you’re nearby and I’ll tell you when the next one is coming up.',
  yes: 'I’m in or near Austin',
  no: 'I’m not near Austin',
  yesThanks: 'Thanks! I’ll tell you about local events.',
  eventsLink: 'See what’s coming up',
  noThanks: 'Thanks for letting me know. Your newsletter stays the same.',
  noReader: 'To answer, use the link in your newsletter email.',
  error: 'Something went wrong. Please try again.',
} as const;
