-- Migration 040: where a subscriber came from, and whether they're local to Austin.
--
-- Written once, at signup on a landing page (/work or /design):
--   utm_source    from ?utm_source= (or its short alias ?src=); 'direct' when neither is set
--   utm_medium    from ?utm_medium=
--   utm_campaign  from ?utm_campaign=
--   page          the landing page signed up on: 'work' or 'design'
--   austin_local  the "I live in or near Austin" checkbox: true or false
--
-- All nullable. NULL means unknown or never asked: rows from before this
-- change, and signups on the purchase thank-you pages. The first answer
-- wins: a later signup with the same email never overwrites these.

ALTER TABLE subscribers
  ADD COLUMN utm_source text,
  ADD COLUMN utm_medium text,
  ADD COLUMN utm_campaign text,
  ADD COLUMN page text CHECK (page IN ('work', 'design')),
  ADD COLUMN austin_local boolean;
