/**
 * Unit tests for Europe/Paris period calculations and French date/time formatters.
 */
import { describe, expect, it } from 'vitest';
import {
  changePeriod,
  formatDate,
  formatTime,
  initialPeriod,
  periodRange,
  weeksInYear,
} from './dates.js';

describe('dates utilities', () => {
  it('computes initial year range in Europe/Paris', () => {
    const period = initialPeriod(new Date('2026-12-31T23:30:00Z'));
    expect(period.year).toBe(2027);
    expect(periodRange(period)).toEqual({ from: '2027-01-01', to: '2027-12-31' });
  });

  it('computes month and ISO week ranges accurately', () => {
    const base = { year: 2026, month: 5, day: 16, isoYear: 2026, week: 20, mode: 'month' };
    expect(periodRange(base)).toEqual({ from: '2026-05-01', to: '2026-05-31' });

    const weekPeriod = changePeriod(base, { mode: 'week', isoYear: 2026, week: 20 });
    expect(periodRange(weekPeriod)).toEqual({ from: '2026-05-11', to: '2026-05-17' });
    expect(weeksInYear(2026)).toBe(53);
  });

  it('formats French dates and optional start times', () => {
    expect(formatDate('2026-05-16')).toContain('2026');
    expect(formatTime('09:00')).toBe('09h00');
    expect(formatTime(null)).toBe('Horaire à préciser');
  });
});
