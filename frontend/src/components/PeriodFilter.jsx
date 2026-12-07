/**
 * Period selector popover supporting year, month, and ISO week granularity.
 */
import { MONTHS } from '../utils/constants.js';
import { changePeriod, weeksInYear } from '../utils/dates.js';

export function PeriodFilter({ period, setPeriod }) {
  const change = patch => setPeriod(current => changePeriod(current, patch));
  const weekMode = period.mode === 'week';
  const year = weekMode ? period.isoYear ?? period.year : period.year;

  const commitYear = event => {
    const parsed = Number(event.target.value);
    if (Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2200) {
      change(weekMode ? { isoYear: parsed } : { year: parsed });
    } else {
      event.target.value = year;
    }
  };

  const commitWeek = event => {
    const parsed = Number(event.target.value);
    if (Number.isInteger(parsed) && parsed >= 1) {
      const clamped = Math.min(parsed, weeksInYear(year));
      event.target.value = clamped;
      change({ week: clamped });
    } else {
      event.target.value = period.week;
    }
  };

  return (
    <div>
      <div className="segmented" role="group" aria-label="Granularité de la période">
        {[
          ['year', 'Année'],
          ['month', 'Mois'],
          ['week', 'Semaine ISO'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={period.mode === mode}
            onClick={() => change({ mode })}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="period-grid">
        <label>
          {weekMode ? 'Année ISO' : 'Année'}
          <input
            key={`${period.mode}-${year}`}
            aria-label={weekMode ? 'Année ISO' : 'Année civile'}
            type="number"
            min="1900"
            max="2200"
            step="1"
            defaultValue={year}
            onBlur={commitYear}
            onKeyDown={event => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
        </label>

        {period.mode === 'month' && (
          <label>
            Mois
            <select
              aria-label="Mois"
              value={period.month}
              onChange={event => change({ month: Number(event.target.value) })}
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}

        {weekMode && (
          <label>
            Semaine ISO
            <input
              key={`${year}-${period.week}`}
              aria-label="Semaine ISO"
              type="number"
              min="1"
              max={weeksInYear(year)}
              step="1"
              defaultValue={period.week}
              onBlur={commitWeek}
              onKeyDown={event => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
