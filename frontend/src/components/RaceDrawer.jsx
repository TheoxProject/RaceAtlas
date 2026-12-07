/**
 * Slide-over right drawer listing race starts grouped by date and event, or showing detail.
 */
import { formatDate, formatTime } from '../utils/dates.js';
import { raceStyle, raceStyleLabel } from '../utils/raceStyles.js';
import { RaceDetail } from './RaceDetail.jsx';

function groupRaces(races) {
  const groups = new Map();
  for (const race of races) {
    const key = race.event_name
      ? `${race.race_date}::${race.event_name}`
      : `${race.race_date}::${race.id}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title: race.event_name || race.name,
        subtitle: `${formatDate(race.race_date)} · ${race.location.commune_name} (${race.location.department})`,
        races: [],
      });
    }
    groups.get(key).races.push(race);
  }
  return [...groups.values()];
}

function RaceCard({ race, onSelect }) {
  const style = raceStyle(race);
  return (
    <button type="button" className="race-card" onClick={() => onSelect(race.id)}>
      <div className="race-card-top">
        <span className="race-card-type">
          <span
            className="legend-swatch"
            style={{ '--race-type-color': style.color }}
            aria-hidden="true"
          />
          <span>{raceStyleLabel(race, style)}</span>
        </span>
        <span className="race-time-badge">{formatTime(race.start_time)}</span>
      </div>

      <span className="race-card-title">{race.name}</span>

      <div className="race-card-meta">
        <span>{race.organizer || 'Organisateur à préciser'}</span>
        <span>
          {race.location.commune_name} ({race.location.department})
        </span>
      </div>

      {race.categories.length > 0 && (
        <div className="category-chips">
          {race.categories.slice(0, 5).map(category => (
            <span key={category.code} className="category-chip">
              {category.label}
            </span>
          ))}
          {race.categories.length > 5 && (
            <span className="category-chip">+{race.categories.length - 5}</span>
          )}
        </div>
      )}
    </button>
  );
}

export function RaceDrawer({
  open,
  title,
  races,
  unlocatedRaces,
  selectedRace,
  onSelectRace,
  onBack,
  onClose,
}) {
  if (!open) return null;

  const groups = groupRaces(races);

  return (
    <aside className="race-drawer" aria-label="Départs et détails des courses">
      <div className="drawer-header">
        <span className="drawer-title">
          {selectedRace ? 'Détail du départ' : title || 'Départs de la sélection'}
        </span>
        <button
          type="button"
          className="text-button"
          aria-label="Fermer le tiroir"
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      <div className="drawer-body">
        {selectedRace ? (
          <RaceDetail race={selectedRace} onBack={onBack} />
        ) : (
          <>
            {groups.length === 0 && unlocatedRaces.length === 0 && (
              <p className="hint">Aucun départ ne correspond à cette sélection.</p>
            )}

            {groups.map(group => (
              <section key={group.key} className="race-group">
                {group.races.length > 1 && (
                  <div className="race-group-heading">
                    <strong>{group.title}</strong>
                    <span>
                      {group.subtitle} · {group.races.length} départs
                    </span>
                  </div>
                )}
                {group.races.map(race => (
                  <RaceCard key={race.id} race={race} onSelect={onSelectRace} />
                ))}
              </section>
            ))}

            {unlocatedRaces.length > 0 && (
              <section className="unlocated-section">
                <h3>Localisations à confirmer ({unlocatedRaces.length})</h3>
                <p className="hint">
                  Ces départs correspondent à vos critères mais n’ont pas encore de coordonnées
                  commune pour le rayon.
                </p>
                {unlocatedRaces.map(race => (
                  <RaceCard key={race.id} race={race} onSelect={onSelectRace} />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
