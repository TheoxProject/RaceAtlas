/**
 * Detailed view of a single race start rendered inside the slide-over drawer.
 */
import { DEPARTMENTS, SPORTS, TYPES } from '../utils/constants.js';
import { formatDate, formatTime } from '../utils/dates.js';

function safeSourceUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function RaceDetail({ race, onBack }) {
  const departmentCode = race.location.department;
  const departmentName = DEPARTMENTS[departmentCode];
  const sourceHref = safeSourceUrl(race.source_url);

  return (
    <article className="race-detail">
      <button type="button" className="text-button" onClick={onBack}>
        ← Retour aux départs
      </button>

      <p className="eyebrow">
        {SPORTS[race.discipline] || race.discipline} · {race.location.commune_name}
      </p>
      <h2>{race.name}</h2>

      {race.event_name && <p className="hint">Manifestation : {race.event_name}</p>}

      <div className="detail-date-row">
        <span>{formatDate(race.race_date)}</span>
        <span className="race-time-badge">{formatTime(race.start_time)}</span>
      </div>

      {race.status === 'cancelled' && (
        <p className="notice danger">Départ annulé.</p>
      )}
      {race.status === 'postponed' && (
        <p className="notice">Départ reporté.</p>
      )}
      {!race.location.coordinates && (
        <p className="notice">Localisation GPS de la commune à confirmer.</p>
      )}

      <dl className="race-facts">
        <div>
          <dt>Type d’épreuve</dt>
          <dd>{TYPES[race.race_type]?.[1] || race.race_type}</dd>
        </div>
        <div>
          <dt>Club / Organisateur</dt>
          <dd>{race.organizer || 'Non précisé'}</dd>
        </div>
        <div>
          <dt>Commune</dt>
          <dd>{race.location.commune_name}</dd>
        </div>
        <div>
          <dt>Département</dt>
          <dd>
            {departmentCode}
            {departmentName ? ` · ${departmentName}` : ''}
          </dd>
        </div>
      </dl>

      <h3>Catégories acceptées</h3>
      {race.categories.length > 0 ? (
        <div className="category-chips">
          {race.categories.map(category => (
            <span key={category.code} className="category-chip">
              {category.label}
            </span>
          ))}
        </div>
      ) : (
        <p className="hint">Catégories non précisées.</p>
      )}

      {sourceHref && (
        <a
          className="source-link"
          href={sourceHref}
          target="_blank"
          rel="noreferrer"
        >
          Consulter la fiche source ↗
        </a>
      )}
    </article>
  );
}
