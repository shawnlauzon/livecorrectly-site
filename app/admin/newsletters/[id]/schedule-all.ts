/**
 * "Schedule all" on the Newsletters page: the issues it schedules, one by one,
 * exactly as each row's Schedule → Regular time would. That's every series
 * issue (not a one-off) whose own Schedule button is enabled: not already
 * scheduled and with subscribers ready for it.
 */
export interface SchedulableIssue {
  number: number;
  oneOff: boolean;
  dueCount: number;
  schedule: unknown | null;
}

export function issuesToScheduleAll<T extends SchedulableIssue>(newsletters: readonly T[]): T[] {
  return newsletters
    .filter(nl => !nl.oneOff && !nl.schedule && nl.dueCount > 0)
    .sort((a, b) => a.number - b.number);
}
