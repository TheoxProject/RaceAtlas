/**
 * Unit tests for monthly calendar grid generation and multi-start day sorting.
 */
import { describe, expect, it } from 'vitest';
import { monthGrid, moveCalendarMonth, projectCalendar } from './calendar.js';

describe('calendar utilities', () => {
  it('builds Monday-to-Sunday month grids', () => {
    const grid = monthGrid(2026, 5);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(day => day.inMonth)).toHaveLength(31);
  });

  it('sorts multiple same-day starts chronologically by start_time', () => {
    const selection = {
      items: [
        { id: 'late', race_date: '2026-05-16', start_time: '15:00' },
        { id: 'unscheduled', race_date: '2026-05-16', start_time: null },
        { id: 'early', race_date: '2026-05-16', start_time: '09:00' },
      ],
      unlocated_items: [{ id: 'cand', race_date: '2026-05-20', start_time: null }],
    };

    const projection = projectCalendar({ mode: 'month', year: 2026, month: 5 }, selection);
    const day16 = projection.days.find(day => day.date === '2026-05-16');

    expect(projection.total).toBe(3);
    expect(day16.items.map(item => item.id)).toEqual(['early', 'late', 'unscheduled']);
    expect(projection.candidates.map(item => item.id)).toEqual(['cand']);
  });

  it('steps across year boundaries smoothly', () => {
    const next = moveCalendarMonth({ mode: 'month', year: 2026, month: 12 }, 1);
    expect(next.year).toBe(2027);
    expect(next.month).toBe(1);
  });
});
