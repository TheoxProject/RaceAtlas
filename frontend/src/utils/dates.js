/**
 * Europe/Paris calendar period helpers, ISO week math, and French date/time formatters.
 */

const DAY_MS = 86400000;

function isoDate(value) {
  return value.toISOString().slice(0, 10);
}

/**
 * Return the current year, month, and day in the Europe/Paris timezone.
 */
export function parisToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  return Object.fromEntries(
    parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]),
  );
}

/**
 * Return the UTC Date corresponding to Monday of the given ISO week.
 */
export function isoMonday(year, week = 1) {
  const fourth = new Date(Date.UTC(year, 0, 4));
  return new Date(+fourth - ((fourth.getUTCDay() + 6) % 7) * DAY_MS + (week - 1) * 7 * DAY_MS);
}

/**
 * Return the number of ISO weeks (52 or 53) in a given ISO year.
 */
export function weeksInYear(year) {
  return Math.round((isoMonday(year + 1) - isoMonday(year)) / (7 * DAY_MS));
}

function anchoredPeriod(date) {
  const thursday = new Date(+date + (3 - ((date.getUTCDay() + 6) % 7)) * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    isoYear,
    week: Math.floor((+date - isoMonday(isoYear)) / (7 * DAY_MS)) + 1,
  };
}

/**
 * Create the default year-mode period anchored to today in Europe/Paris.
 */
export function initialPeriod(now = new Date()) {
  const today = parisToday(now);
  return {
    mode: 'year',
    ...anchoredPeriod(new Date(Date.UTC(today.year, today.month - 1, today.day))),
  };
}

/**
 * Apply a mode, year, month, or ISO week update while preserving anchor consistency.
 */
export function changePeriod(period, patch) {
  const mode = patch.mode ?? period.mode;
  if (patch.isoYear !== undefined || patch.week !== undefined) {
    const isoYear = patch.isoYear ?? period.isoYear ?? period.year;
    const week = Math.min(patch.week ?? period.week, weeksInYear(isoYear));
    if (isoYear === (period.isoYear ?? period.year) && week === period.week) {
      return mode === period.mode ? period : { ...period, mode };
    }
    return { ...period, ...patch, ...anchoredPeriod(isoMonday(isoYear, week)) };
  }
  if (patch.year !== undefined || patch.month !== undefined) {
    const year = patch.year ?? period.year;
    const month = patch.month ?? period.month;
    if (year === period.year && month === period.month) {
      return mode === period.mode ? period : { ...period, mode };
    }
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      ...period,
      ...patch,
      ...anchoredPeriod(new Date(Date.UTC(year, month - 1, Math.min(period.day ?? 1, lastDay)))),
    };
  }
  return mode === period.mode ? period : { ...period, mode };
}

/**
 * Step the active period backward (-1) or forward (+1) according to its granularity.
 */
export function stepPeriod(period, delta) {
  const step = delta < 0 ? -1 : 1;
  if (period.mode === 'year') {
    const year = Math.min(2200, Math.max(1900, period.year + step));
    return changePeriod(period, { year });
  }
  if (period.mode === 'month') {
    const totalMonths = period.year * 12 + (period.month - 1) + step;
    const rawYear = Math.floor(totalMonths / 12);
    if (rawYear < 1900) return changePeriod(period, { year: 1900, month: 1 });
    if (rawYear > 2200) return changePeriod(period, { year: 2200, month: 12 });
    return changePeriod(period, { year: rawYear, month: (totalMonths % 12) + 1 });
  }
  const isoYear = period.isoYear ?? period.year;
  let nextWeek = period.week + step;
  let nextIsoYear = isoYear;
  if (nextWeek < 1) {
    nextIsoYear = Math.max(1900, isoYear - 1);
    nextWeek = nextIsoYear === isoYear ? 1 : weeksInYear(nextIsoYear);
  } else if (nextWeek > weeksInYear(isoYear)) {
    nextIsoYear = Math.min(2200, isoYear + 1);
    nextWeek = nextIsoYear === isoYear ? weeksInYear(isoYear) : 1;
  }
  return changePeriod(period, { isoYear: nextIsoYear, week: nextWeek });
}

/**
 * Compute inclusive [from, to] ISO date bounds for the active period mode.
 */
export function periodRange(period) {
  if (period.mode === 'week') {
    const year = period.isoYear ?? period.year;
    const from = isoMonday(year, Math.min(period.week, weeksInYear(year)));
    return { from: isoDate(from), to: isoDate(new Date(+from + 6 * DAY_MS)) };
  }
  const month = period.mode === 'month' ? period.month : 1;
  return {
    from: isoDate(new Date(Date.UTC(period.year, month - 1, 1))),
    to: isoDate(new Date(Date.UTC(period.year, period.mode === 'month' ? month : 12, 0))),
  };
}

/**
 * Format an ISO YYYY-MM-DD date string for French display.
 */
export function formatDate(value) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });
}

/**
 * Format an optional HH:MM start time into French display (e.g., "09h00").
 */
export function formatTime(value) {
  if (!value) return 'Horaire à préciser';
  return value.replace(':', 'h');
}
