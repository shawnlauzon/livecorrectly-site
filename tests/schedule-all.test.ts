import { describe, it, expect } from 'vitest';
import { issuesToScheduleAll } from '@/app/admin/newsletters/[id]/schedule-all';

const issue = (number: number, over: Partial<{ oneOff: boolean; dueCount: number; schedule: object | null }> = {}) => ({
  number, oneOff: false, dueCount: 3, schedule: null, ...over,
});

describe('Schedule all', () => {
  it('takes each series issue whose own Schedule button is enabled, in number order', () => {
    const list = [
      issue(15),
      issue(13),
      issue(14, { dueCount: 0 }),            // no one ready: its Schedule is disabled
      issue(12, { schedule: { id: 1 } }),   // already scheduled
      issue(10002, { oneOff: true }),       // a one-off
    ];
    expect(issuesToScheduleAll(list).map(nl => nl.number)).toEqual([13, 15]);
  });

  it('is empty when nothing can be scheduled', () => {
    expect(issuesToScheduleAll([issue(3, { dueCount: 0 })])).toEqual([]);
  });
});
