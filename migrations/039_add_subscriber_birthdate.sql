-- Migration 039: subscribers.birthdate — the moment of birth, in UTC.
--
-- For telling when someone is due for a cycle (a return, an opposition)
-- without digging through the chart JSON.
--
-- It is a GENERATED column read from the engine output the row already holds
-- (chart.meta.birthData.time.utc), not a second copy to keep in step: when a
-- chart is regenerated the birthdate follows, and nothing can write to it.
--
-- When the person didn't know their birth time, the chart was generated for
-- 12:00 local time, so the birthdate is noon on their birth day. Check
-- birth_input->>'timeUnknown' before relying on the time of day.
--
-- NULL when the chart has no UTC birth time in the expected form.

-- A text -> timestamptz cast is not IMMUTABLE in Postgres (for a value with no
-- offset it depends on the session time zone), and a generated column needs an
-- immutable expression. This wrapper only converts values that end in "Z"
-- (explicit UTC), for which the result never depends on the session.
CREATE FUNCTION utc_iso_to_timestamptz(value text) RETURNS timestamptz
  LANGUAGE sql
  IMMUTABLE
  PARALLEL SAFE
  RETURN CASE
    WHEN value ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' THEN value::timestamptz
  END;

ALTER TABLE subscribers
  ADD COLUMN birthdate timestamptz
  GENERATED ALWAYS AS (utc_iso_to_timestamptz(chart #>> '{meta,birthData,time,utc}')) STORED;

-- After running: every subscriber with a chart should have a birthdate.
-- This should return 0.
--   SELECT count(*) FROM subscribers WHERE chart IS NOT NULL AND birthdate IS NULL;
