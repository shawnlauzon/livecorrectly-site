import { describe, it, expect } from 'vitest';
import { byFirstName } from '@/app/admin/newsletters/[id]/[number]/subscriber-order';

const person = (first_name: string, last_name: string | null = null) => ({ first_name, last_name });
const names = (people: Array<{ first_name: string; last_name: string | null }>) =>
  [...people].sort(byFirstName).map(p => [p.first_name, p.last_name].filter(Boolean).join(' '));

describe('the preview\'s list of readers', () => {
  it('is in order of first name, ignoring case', () => {
    expect(names([person('maria'), person('Zoe'), person('Ana'), person('Ben')]))
      .toEqual(['Ana', 'Ben', 'maria', 'Zoe']);
  });

  it('puts people with the same first name in order of last name', () => {
    expect(names([person('Sam', 'Young'), person('Sam'), person('Sam', 'Adams')]))
      .toEqual(['Sam', 'Sam Adams', 'Sam Young']);
  });

  it('sorts accented first names with their letter', () => {
    expect(names([person('Zed'), person('Émile'), person('Eva')])).toEqual(['Émile', 'Eva', 'Zed']);
  });
});
