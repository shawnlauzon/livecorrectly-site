-- Migration 043: Rename the attract-clients title's variables.
--
-- The editor's variables for the title's words were renamed in code:
--
--   lc_quality_word  ->  lc_quality_type
--   lc_circuit_word  ->  lc_circuit_type
--   lc_style_word    ->  lc_communication_type
--
-- Saved issues (today only the attract-clients lead magnet) still say the old
-- names, in their HTML ({{ lc_quality_word | capitalize }}) and in the
-- editor's JSON (variable chips' "variableId"). Run this together with the
-- deploy of that rename: before it, the old code reads the new names as
-- blanks; after it, the new code reads the old names as blanks.

UPDATE newsletter_issues
SET
  body_html = replace(replace(replace(body_html,
    'lc_quality_word', 'lc_quality_type'),
    'lc_circuit_word', 'lc_circuit_type'),
    'lc_style_word', 'lc_communication_type'),
  body_json = replace(replace(replace(body_json::text,
    'lc_quality_word', 'lc_quality_type'),
    'lc_circuit_word', 'lc_circuit_type'),
    'lc_style_word', 'lc_communication_type')::jsonb,
  postscripts = replace(replace(replace(postscripts::text,
    'lc_quality_word', 'lc_quality_type'),
    'lc_circuit_word', 'lc_circuit_type'),
    'lc_style_word', 'lc_communication_type')::jsonb
WHERE body_html ~ 'lc_(quality|circuit|style)_word'
   OR body_json::text ~ 'lc_(quality|circuit|style)_word'
   OR postscripts::text ~ 'lc_(quality|circuit|style)_word';
