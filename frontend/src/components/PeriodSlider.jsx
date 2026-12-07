/**
 * Floating top-center period slider supporting year, month, and ISO week granularity.
 */
import { MONTHS } from '../utils/constants.js';
import { changePeriod, stepPeriod, weeksInYear } from '../utils/dates.js';

function periodSummary(period) {
  if (period.mode === 'month') {
    return `${MONTHS[period.month - 1]} ${period.year}`;
  }
  if (period.mode === 'week') {
    return `Sem. ${period.week} · ${period.isoYear ?? period.year}`;
  }
  return `Année ${period.year}`;
}

export function PeriodSlider({ period, setPeriod }) {
  const isoYear = period.isoYear ?? period.year;
  const maxWeek = weeksInYear(isoYear);

  let min = 0;
  let max = 12;
  let value = 0;
  let minLabel = 'An';
  let maxLabel = 'Déc';

  if (period.mode === 'month') {
    min = 1;
    max = 12;
    value = period.month;
    minLabel = 'Jan';
    maxLabel = 'Déc';
  } else if (period.mode === 'week') {
    min = 1;
    max = maxWeek;
    value = Math.min(period.week, maxWeek);
    minLabel = 'S1';
    maxLabel = `S${maxWeek}`;
  }

  const handleSliderChange = event => {
    const next = Number(event.target.value);
    if (period.mode === 'year') {
      if (next >= 1) {
        setPeriod(current => changePeriod(current, { mode: 'month', month: next }));
      }
      return;
    }
    if (period.mode === 'month') {
      setPeriod(current => changePeriod(current, { month: next }));
      return;
    }
    setPeriod(current => changePeriod(current, { week: next }));
  };

  return (
    <section className="period-slider-bar" aria-label="Période des courses">
      <div className="segmented" role="group" aria-label="Granularité de la période">
        {[
          ['year', 'Année'],
          ['month', 'Mois'],
          ['week', 'Sem.'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={period.mode === mode}
            onClick={() => setPeriod(current => changePeriod(current, { mode }))}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="period-slider-main">
        <div className="period-slider-top">
          <span className="period-readout" aria-live="polite">
            {periodSummary(period)}
          </span>
          <div className="period-step-group">
            <button
              type="button"
              className="period-step-btn"
              aria-label="Période précédente"
              onClick={() => setPeriod(current => stepPeriod(current, -1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="period-step-btn"
              aria-label="Période suivante"
              onClick={() => setPeriod(current => stepPeriod(current, 1))}
            >
              ›
            </button>
          </div>
        </div>

        <div className="period-slider-track">
          <span className="period-bound">{minLabel}</span>
          <input
            type="range"
            className="period-range"
            aria-label="Sélecteur de période"
            min={min}
            max={max}
            step={1}
            value={value}
            onChange={handleSliderChange}
          />
          <span className="period-bound period-bound-end">{maxLabel}</span>
        </div>
      </div>
    </section>
  );
}
