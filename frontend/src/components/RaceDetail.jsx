/**
 * Detailed view of a single race start rendered inside the slide-over drawer.
 */
import { useState } from 'react';
import { DEPARTMENTS, SPORTS, TYPES } from '../utils/constants.js';
import { formatDate, formatTime } from '../utils/dates.js';
import { SEASON_STATUSES } from '../utils/season.js';

function safeSourceUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function RaceDetail({
  race,
  savedEntry = null,
  saving = false,
  onSaveRace,
  onRemoveRace,
  onBack,
}) {
  const departmentCode = race.location.department;
  const departmentName = DEPARTMENTS[departmentCode];
  const sourceHref = safeSourceUrl(race.source_url);
  const [noteDraft, setNoteDraft] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);

  const noteValue = noteDraft !== null ? noteDraft : savedEntry?.note || '';

  const handleSave = async payload => {
    if (!onSaveRace) return;
    setSaveError('');
    setNoteSavedFeedback(false);
    try {
      await onSaveRace(race.id, payload);
      if ('note' in payload) {
        setNoteDraft(null);
        setNoteSavedFeedback(true);
      }
    } catch (err) {
      setSaveError(err.message || 'Impossible d’enregistrer les modifications.');
    }
  };

  const handleRemove = async () => {
    if (!onRemoveRace) return;
    setSaveError('');
    setNoteSavedFeedback(false);
    try {
      await onRemoveRace(race.id);
      setNoteDraft(null);
    } catch (err) {
      setSaveError(err.message || 'Impossible de retirer ce départ.');
    }
  };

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

      {(onSaveRace || savedEntry) && (
        <section className="detail-season-box" aria-label="Suivi dans Ma saison">
          <div className="detail-season-header">
            <h3>Ma saison</h3>
            {savedEntry && onRemoveRace && (
              <button
                type="button"
                className="text-button danger-text"
                disabled={saving}
                onClick={handleRemove}
              >
                Retirer
              </button>
            )}
          </div>

          {!savedEntry ? (
            <button
              type="button"
              className="primary-cta detail-save-btn"
              disabled={saving}
              onClick={() => handleSave({ status: 'interested' })}
            >
              ★ Ajouter à ma saison
            </button>
          ) : (
            <>
              <div className="season-status-pills" role="group" aria-label="Statut de suivi">
                {SEASON_STATUSES.map(status => (
                  <button
                    key={status.code}
                    type="button"
                    className="season-status-pill"
                    aria-pressed={savedEntry.status === status.code}
                    disabled={saving}
                    onClick={() => handleSave({ status: status.code })}
                  >
                    {status.label}
                  </button>
                ))}
              </div>

              {savedEntry.status === 'registered' && (
                <p className="hint season-ffc-inline">
                  Déclaratif : votre engagement n’est pas vérifié auprès de la FFC.
                </p>
              )}

              <form
                className="detail-note-form"
                onSubmit={event => {
                  event.preventDefault();
                  handleSave({ note: noteValue });
                }}
              >
                <label>
                  Note personnelle
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={noteValue}
                    onChange={event => {
                      setNoteSavedFeedback(false);
                      setNoteDraft(event.target.value);
                    }}
                    placeholder="Objectif, matériel, covoiturage…"
                  />
                </label>
                <div className="detail-note-footer">
                  <button type="submit" className="outline-button" disabled={saving}>
                    Enregistrer la note
                  </button>
                  {noteSavedFeedback && <span className="hint">Note enregistrée</span>}
                </div>
              </form>
            </>
          )}

          {saveError && (
            <p className="notice danger" role="alert">
              {saveError}
            </p>
          )}
        </section>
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
