-- Migration 042: An issue's metadata.
--
-- Settings only some issues use, kept together in one JSON object so a new
-- one needs no new column. Read and written through cleanLeadMagnetMetadata()
-- (lib/newsletter/lead-magnet.ts), which keeps only the known keys:
--
--   landingPitch  what an unknown visitor reads above a lead magnet's sign-up
--                 form (moved here from the landing_pitch column, 041)
--   submitButton  a lead magnet's sign-up button wording ("See my design"
--                 when unset)

ALTER TABLE newsletter_issues
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE newsletter_issues
  SET metadata = jsonb_build_object('landingPitch', landing_pitch)
  WHERE landing_pitch <> '';

ALTER TABLE newsletter_issues DROP COLUMN landing_pitch;
