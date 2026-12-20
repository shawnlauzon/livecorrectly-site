/**
 * Lead magnets are newsletter_issues rows with `lead_magnet = true`, numbered
 * after this base (20001, 20002, …) so they never take a series slot or a
 * one-off number. Code decides whether a row is a lead magnet from its
 * `lead_magnet` column; the base only chooses which numbers they are given.
 */
export const LEAD_MAGNET_NUMBER_BASE = 20000;
