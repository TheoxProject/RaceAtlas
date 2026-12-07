/**
 * Monthly calendar overlay displaying race starts per day with start times.
 */
import { moveCalendarMonth } from '../utils/calendar.js';
import { MONTHS, WEEKDAYS } from '../utils/constants.js';
import { formatTime } from '../utils/dates.js';
import { raceStyle, raceStyleLabel } from '../utils/raceStyles.js';

function formatDayAria(date) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

export function CalendarView({
  period,
  setPeriod,
  projection,
  status,
  savedIds,
  onSelectDay,
  onSelectRace,
  onSelectCandidates,
}) {
  return (
    <section
      className="calendar-overlay"
      aria-label="Calendrier mensuel des départs"
      aria-busy={status === 'loading'}
    >
      <div className="calendar-container">
        <div className="calendar-header">
          <div>
            <p className="eyebrow">Votre saison, départ par départ</p>
            <h2>
              {MONTHS[period.month - 1]} {period.year} · {projection.total} départ
              {projection.total !== 1 && 's'}
            </h2>
          </div>

          <div className="calendar-nav">
            <button
              type="button"
              className="outline-button"
              aria-label="Mois précédent"
              onClick={() => setPeriod(current => moveCalendarMonth(current, -1))}
            >
              ← Précédent
            </button>
            <button
              type="button"
              className="outline-button"
              aria-label="Mois suivant"
              onClick={() => setPeriod(current => moveCalendarMonth(current, 1))}
            >
              Suivant →
            </button>
          </div>
        </div>

        <table className="calendar-grid">
          <caption className="visually-hidden">
            Départs de {MONTHS[period.month - 1]} {period.year}
          </caption>
          <thead>
            <tr>
              {WEEKDAYS.map(day => (
                <th key={day} scope="col">
                  {day.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: projection.days.length / 7 }, (_, week) => (
              <tr key={week}>
                {projection.days.slice(week * 7, week * 7 + 7).map(day => (
                  <td
                    key={day.date}
                    data-date={day.date}
                    className={day.inMonth ? '' : 'outside-month'}
                  >
                    <button
                      type="button"
                      className="calendar-day-btn"
                      disabled={!day.inMonth || status !== 'ready'}
                      aria-label={`${formatDayAria(day.date)} · ${day.items.length} départ${day.items.length !== 1 ? 's' : ''}`}
                      onClick={() => onSelectDay(day)}
                    >
                      <span>{day.day}</span>
                      {day.items.length > 0 && (
                        <small>
                          {day.items.length} départ{day.items.length > 1 && 's'}
                        </small>
                      )}
                    </button>

                    <div className="calendar-chips">
                      {day.items.slice(0, 3).map(race => {
                        const style = raceStyle(race);
                        const isSaved = Boolean(savedIds?.has(race.id));
                        const title = `${race.start_time ? `${formatTime(race.start_time)} · ` : ''}${race.name} · ${raceStyleLabel(race, style)}${isSaved ? ' · Dans Ma saison' : ''}`;
                        return (
                          <button
                            key={race.id}
                            type="button"
                            className={`calendar-chip ${isSaved ? 'is-saved' : ''}`}
                            data-race-id={race.id}
                            style={{ '--race-type-color': style.color }}
                            title={title}
                            onClick={() => onSelectRace(race, day)}
                          >
                            {isSaved ? '★ ' : ''}
                            {race.start_time ? `${formatTime(race.start_time)} ` : ''}
                            {race.name}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {status === 'ready' && projection.candidates.length > 0 && (
          <div className="calendar-candidates">
            <span>
              {projection.candidates.length} départ{projection.candidates.length > 1 && 's'} sans
              coordonnées de commune dans le rayon.
            </span>
            <button type="button" onClick={() => onSelectCandidates(projection.candidates)}>
              Voir les localisations à confirmer
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
