// A plain module, not 'use client': the server page reads it too (a client
// module's exports aren't values on the server).
/** Wording on the Austin page (draft for Shawn's approval). */
export const AUSTIN_COPY = {
  heading: 'Are you in or near Austin?',
  intro: 'Now and then I send emails just for people in or near Austin, about local events. Want them? Your email is never given or sold to anyone else.',
  yes: 'Yes, tell me about local events',
  no: 'No thanks',
  yesThanks: 'You’re in. I’ll email you about local events in Austin.',
  noThanks: 'No problem. Your newsletter stays the same.',
  noReader: 'To answer, use the link in your newsletter email.',
  error: 'Something went wrong. Please try again.',
} as const;
