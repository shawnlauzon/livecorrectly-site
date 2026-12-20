-- Migration 041: Lead magnets.
--
-- A lead magnet is a personalized page written in the newsletter editor and
-- served at its own top-level address, unlocked by an emailed link. It is a
-- newsletter_issues row with lead_magnet = true: every issue query filters it
-- out, so it never takes a series slot, appears in the library or is sent.
-- Lead magnets are numbered from LEAD_MAGNET_NUMBER_BASE
-- (lib/newsletter/lead-magnet.ts); every check uses this column, not the
-- number range.
--
--   lead_magnet    true for a lead magnet, false for every issue
--   landing_pitch  what an unknown visitor reads above the sign-up form
--
-- subscribers.page (the page someone signed up on) was 'work' or 'design';
-- it can now also be a lead magnet's slug, so any lowercase slug is allowed.

ALTER TABLE newsletter_issues
  ADD COLUMN lead_magnet boolean NOT NULL DEFAULT false,
  ADD COLUMN landing_pitch text NOT NULL DEFAULT '';
ALTER TABLE subscribers DROP CONSTRAINT subscribers_page_check;
ALTER TABLE subscribers ADD CONSTRAINT subscribers_page_check
  CHECK (page ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
