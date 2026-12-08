import { describe, expect, it } from 'vitest';
import { daysUntil, describeDue, parseDate } from '../src/dates.js';

const now = new Date(2026, 11, 6, 15, 30);

describe('parseDate', () => {
  it.each([
    ['today', '2026-12-06'],
    ['Tomorrow', '2026-12-07'],
    ['завтра', '2026-12-07'],
    ['послезавтра', '2026-12-08'],
    ['+3d', '2026-12-09'],
    ['2w', '2026-12-20'],
    ['mon', '2026-12-07'],
    ['sun', '2026-12-13'],
    ['пт', '2026-12-11'],
    ['2027-01-15', '2027-01-15'],
    ['25.12', '2026-12-25'],
    ['01.02', '2027-02-01'],
    ['1.3.27', '2027-03-01'],
  ])('%s -> %s', (input, expected) => {
    expect(parseDate(input, now)).toBe(expected);
  });

  it.each(['xyz', '31.02', '2026-13-01', ''])('rejects %s', (input) => {
    expect(parseDate(input, now)).toBeNull();
  });
});

describe('describeDue', () => {
  it('describes relative dates', () => {
    expect(describeDue('2026-12-04', now)).toBe('overdue 2d');
    expect(describeDue('2026-12-06', now)).toBe('today');
    expect(describeDue('2026-12-07', now)).toBe('tomorrow');
    expect(describeDue('2026-12-10', now)).toBe('in 4d');
    expect(describeDue('2027-01-10', now)).toBe('2027-01-10');
  });

  it('counts days across DST-free calendar days', () => {
    expect(daysUntil('2027-03-06', now)).toBe(90);
  });
});
