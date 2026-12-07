/**
 * Monthly calendar grid builder and race-start day projection sorted by start time.
 */
import { changePeriod, periodRange } from './dates.js';

export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2200;
const DAY_MS = 86400000;

function validMonth(year, month) {
  return (
    Number.isInteger(year) &&
    year >= MIN_CALENDAR_YEAR &&
    year <= MAX_CALENDAR_YEAR &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12
  );
}

/**
 * Switch the active period to month mode at the requested year and month.
 */
export function selectCalendarMonth(period, year = period.year, month = period.month) {
  if (!validMonth(year, month)) return period;
  return changePeriod(period, { mode: 'month', year, month });
}

/**
 * Step the calendar period forward or backward by delta months.
 */
export function moveCalendarMonth(period, delta) {
  if (!validMonth(period.year, period.month) || !Number.isSafeInteger(delta)) return period;
  const index = period.year * 12 + period.month - 1 + delta;
  return selectCalendarMonth(period, Math.floor(index / 12), (index % 12) + 1);
}

/**
 * Generate Monday-to-Sunday cells covering the requested month.
 */
export function monthGrid(year, month) {
  if (!validMonth(year, month)) return [];
  const first = new Date(Date.UTC(year, month - 1, 1));
  const last = new Date(Date.UTC(year, month, 0));
  const start = +first - ((first.getUTCDay() + 6) % 7) * DAY_MS;
  const end = +last + ((7 - last.getUTCDay()) % 7) * DAY_MS;
  const days = [];
  for (let cursor = start; cursor <= end; cursor += DAY_MS) {
    const date = new Date(cursor);
    days.push({
      date: date.toISOString().slice(0, 10),
      day: date.getUTCDate(),
      inMonth: date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month,
      items: [],
    });
  }
  return days;
}

function compareStartTime(a, b) {
  const ta = a.start_time || '99:99';
  const tb = b.start_time || '99:99';
  if (ta !== tb) return ta.localeCompare(tb);
  return a.id.localeCompare(b.id);
}

/**
 * Project located and unlocated race starts onto the active calendar month grid.
 */
export function projectCalendar(period, selection) {
  const days = monthGrid(period.year, period.month);
  if (!days.length) return { days, items: [], candidates: [], total: 0 };
  const range = periodRange({ ...period, mode: 'month' });
  const items = (selection?.items || [])
    .filter(race => race.race_date >= range.from && race.race_date <= range.to)
    .sort((a, b) => (a.race_date !== b.race_date ? a.race_date.localeCompare(b.race_date) : compareStartTime(a, b)));
  const candidates = (selection?.unlocated_items || []).filter(
    race => race.race_date >= range.from && race.race_date <= range.to,
  );
  return {
    days: days.map(day => ({
      ...day,
      items: day.inMonth ? items.filter(race => race.race_date === day.date) : [],
    })),
    items,
    candidates,
    total: items.length,
  };
}
