/**
 * Wide floating My Season & Account modal with tabs, status summary, search/temporal filters, alerts, inline notes, and .ics export.
 */
import { useEffect, useMemo, useState } from 'react';
import { formatDate, formatTime, parisToday } from '../utils/dates.js';
import { downloadSeasonIcs } from '../utils/icsExport.js';
import { raceStyle, raceStyleLabel } from '../utils/raceStyles.js';
import { SEASON_STATUSES, userInitials } from '../utils/season.js';
import { AccountPanel } from './AccountPanel.jsx';
import { RaceTypeIcon } from './RaceTypeIcon.jsx';

function SeasonRaceRow({ item, busy, onStatusChange, onNoteSave, onRemove, onOpenRace }) {
  const race = item.race;
  const style = raceStyle(race);
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(item.note || '');

  const handleSaveNote = async event => {
    event.preventDefault();
    await onNoteSave(item.race_id, draftNote);
    setEditingNote(false);
  };

  return (
    <article className="season-row" data-race-id={item.race_id}>
      <div className="season-row-main">
        <div className="season-row-top">
          <span className="race-card-type">
            <span
              className="legend-icon"
              style={{ '--race-type-color': style.color }}
              aria-hidden="true"
            >
              <RaceTypeIcon name={style.icon} size={12} />
            </span>
            <span>{raceStyleLabel(race, style)}</span>
          </span>

          <div className="season-row-timing">
            <span>{formatDate(race.race_date)}</span>
            <span className="race-time-badge">{formatTime(race.start_time)}</span>
          </div>
        </div>

        <h3 className="season-row-title">{race.name}</h3>
        <p className="season-row-meta">
          {race.location.commune_name} ({race.location.department})
          {race.organizer ? ` · ${race.organizer}` : ''}
          {race.status === 'cancelled' && ' · Départ annulé'}
          {race.status === 'postponed' && ' · Départ reporté'}
        </p>

        <div className="season-status-pills" role="group" aria-label={`Statut pour ${race.name}`}>
          {SEASON_STATUSES.map(status => (
            <button
              key={status.code}
              type="button"
              className="season-status-pill"
              aria-pressed={item.status === status.code}
              disabled={busy}
              onClick={() => onStatusChange(item.race_id, status.code)}
            >
              {status.label}
            </button>
          ))}
        </div>

        {editingNote ? (
          <form className="season-note-form" onSubmit={handleSaveNote}>
            <textarea
              rows={2}
              maxLength={500}
              aria-label={`Note personnelle pour ${race.name}`}
              value={draftNote}
              onChange={event => setDraftNote(event.target.value)}
              placeholder="Objectif, parcours, logistique…"
            />
            <div className="season-note-actions">
              <button type="submit" className="primary-cta" disabled={busy}>
                Enregistrer
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setDraftNote(item.note || '');
                  setEditingNote(false);
                }}
              >
                Annuler
              </button>
            </div>
          </form>
        ) : (
          item.note && <p className="season-note-preview">{item.note}</p>
        )}
      </div>

      <div className="season-row-actions">
        <button type="button" className="outline-button" onClick={() => onOpenRace(item.race_id)}>
          Voir la fiche
        </button>
        {!editingNote && (
          <button
            type="button"
            className="outline-button"
            onClick={() => {
              setDraftNote(item.note || '');
              setEditingNote(true);
            }}
          >
            {item.note ? 'Modifier la note' : 'Ajouter une note'}
          </button>
        )}
        <button
          type="button"
          className="text-button danger-text"
          disabled={busy}
          onClick={() => onRemove(item.race_id)}
        >
          Retirer
        </button>
      </div>
    </article>
  );
}

function todayParisIso() {
  const { year, month, day } = parisToday();
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function SeasonModal(props) {
  if (!props.open) return null;
  return <SeasonModalDialog {...props} />;
}

function SeasonModalDialog({
  onClose,
  user,
  auth = null,
  season,
  onSignOut,
  onOpenRace,
  onAccountDeleted,
}) {
  const [activeTab, setActiveTab] = useState('season');
  const [statusFilter, setStatusFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const years = useMemo(() => {
    const unique = new Set(
      season.items.map(item => item.race?.race_date?.slice(0, 4)).filter(Boolean),
    );
    return [...unique].sort();
  }, [season.items]);

  const alertItems = useMemo(
    () =>
      season.items.filter(
        item => item.race?.status === 'cancelled' || item.race?.status === 'postponed',
      ),
    [season.items],
  );

  const todayIso = useMemo(() => todayParisIso(), []);

  const filteredItems = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return season.items.filter(item => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (yearFilter !== 'all' && !item.race?.race_date?.startsWith(yearFilter)) return false;
      if (timeFilter === 'upcoming' && (item.race?.race_date || '') < todayIso) return false;
      if (timeFilter === 'past' && (item.race?.race_date || '') >= todayIso) return false;
      if (needle) {
        const haystack = [
          item.race?.name,
          item.race?.event_name,
          item.race?.location?.commune_name,
          item.race?.organizer,
          item.note,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [season.items, statusFilter, yearFilter, timeFilter, searchQuery, todayIso]);

  const handleStatusChange = async (raceId, status) => {
    setActionError('');
    try {
      await season.saveRace(raceId, { status });
    } catch (err) {
      setActionError(err.message || 'Impossible de mettre à jour le statut.');
    }
  };

  const handleNoteSave = async (raceId, note) => {
    setActionError('');
    try {
      await season.saveRace(raceId, { note });
    } catch (err) {
      setActionError(err.message || 'Impossible d’enregistrer la note.');
    }
  };

  const handleRemove = async raceId => {
    setActionError('');
    try {
      await season.removeRace(raceId);
    } catch (err) {
      setActionError(err.message || 'Impossible de retirer la course.');
    }
  };

  const handleExport = () => {
    const itemsToExport = filteredItems.length > 0 ? filteredItems : season.items;
    downloadSeasonIcs(itemsToExport);
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section
        className="modal-card season-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="season-modal-title"
        onClick={event => event.stopPropagation()}
      >
        <header className="modal-header season-modal-header">
          <div className="season-account-block">
            <span className="account-avatar" aria-hidden="true">
              {userInitials(user)}
            </span>
            <div>
              <h2 id="season-modal-title">
                {activeTab === 'account' ? 'Mon compte' : 'Ma saison'}
              </h2>
              <p className="season-account-identity">
                {user?.name ? `${user.name} · ` : ''}
                {user?.email || ''}
              </p>
            </div>
          </div>

          <div className="season-header-actions">
            {activeTab === 'season' && (
              <button
                type="button"
                className="outline-button"
                disabled={season.items.length === 0}
                onClick={handleExport}
              >
                Exporter .ics
              </button>
            )}
            <button type="button" className="outline-button" onClick={onSignOut}>
              Déconnexion
            </button>
            <button
              type="button"
              className="text-button"
              aria-label="Fermer Ma saison"
              onClick={onClose}
            >
              ✕
            </button>
          </div>
        </header>

        <div className="season-modal-tabs" role="tablist" aria-label="Sections du compte">
          <button
            type="button"
            role="tab"
            className="season-modal-tab"
            aria-selected={activeTab === 'season'}
            onClick={() => setActiveTab('season')}
          >
            Ma saison
          </button>
          <button
            type="button"
            role="tab"
            className="season-modal-tab"
            aria-selected={activeTab === 'account'}
            onClick={() => setActiveTab('account')}
          >
            Mon compte
          </button>
        </div>

        {activeTab === 'season' ? (
          <>
            <div className="season-toolbar">
              <div className="season-summary-pills" role="group" aria-label="Filtrer par statut">
                <button
                  type="button"
                  className="summary-pill"
                  aria-pressed={statusFilter === 'all'}
                  onClick={() => setStatusFilter('all')}
                >
                  Toutes <strong>{season.total}</strong>
                </button>
                {SEASON_STATUSES.map(status => (
                  <button
                    key={status.code}
                    type="button"
                    className="summary-pill"
                    aria-pressed={statusFilter === status.code}
                    onClick={() => setStatusFilter(status.code)}
                  >
                    {status.label} <strong>{season.counts[status.code] || 0}</strong>
                  </button>
                ))}
              </div>

              <label className="season-year-filter">
                <span className="visually-hidden">Filtrer par année</span>
                <select value={yearFilter} onChange={event => setYearFilter(event.target.value)}>
                  <option value="all">Toutes les années</option>
                  {years.map(year => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {season.items.length > 0 && (
              <div className="season-filter-row">
                <input
                  type="search"
                  className="season-search-input"
                  aria-label="Rechercher dans Ma saison"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                  placeholder="Rechercher une course, commune, club ou note…"
                />

                <div className="segmented season-time-filter" role="group" aria-label="Filtrer par période">
                  {[
                    ['all', 'Toutes'],
                    ['upcoming', 'À venir'],
                    ['past', 'Passées'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={timeFilter === value}
                      onClick={() => setTimeFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {filteredItems.length !== season.items.length && (
                  <span className="season-filtered-count">
                    {filteredItems.length} / {season.items.length} affichées
                  </span>
                )}
              </div>
            )}

            <p className="season-ffc-note">
              Le statut « Inscrit » est déclaratif et n’est pas vérifié auprès de la FFC.
            </p>

            <div className="modal-body season-modal-body">
              {alertItems.length > 0 && (
                <div className="season-alert-banner" role="status">
                  <strong>
                    {alertItems.length === 1
                      ? '1 course suivie a changé de statut :'
                      : `${alertItems.length} courses suivies ont changé de statut :`}
                  </strong>{' '}
                  {alertItems
                    .map(
                      item =>
                        `${item.race.name} (${item.race.status === 'cancelled' ? 'annulée' : 'reportée'})`,
                    )
                    .join(' · ')}
                </div>
              )}

              {season.error && (
                <div className="notice danger" role="alert">
                  <span>{season.error} </span>
                  <button type="button" className="text-button" onClick={season.refreshSeason}>
                    Réessayer
                  </button>
                </div>
              )}

              {actionError && (
                <p className="notice danger" role="alert">
                  {actionError}
                </p>
              )}

              {season.status === 'loading' && season.items.length === 0 ? (
                <p className="hint">Chargement de votre calendrier personnel…</p>
              ) : season.items.length === 0 ? (
                <div className="season-empty">
                  <h3>Aucune course sauvegardée pour l’instant</h3>
                  <p className="hint">
                    Cliquez sur ☆ dans la liste ou ouvrez la fiche d’un départ pour préparer votre
                    saison.
                  </p>
                  <button type="button" className="primary-cta" onClick={onClose}>
                    Explorer les courses
                  </button>
                </div>
              ) : filteredItems.length === 0 ? (
                <p className="hint">Aucune course ne correspond à ce filtre dans Ma saison.</p>
              ) : (
                <div className="season-list">
                  {filteredItems.map(item => (
                    <SeasonRaceRow
                      key={item.race_id}
                      item={item}
                      busy={season.savingIds.has(item.race_id)}
                      onStatusChange={handleStatusChange}
                      onNoteSave={handleNoteSave}
                      onRemove={handleRemove}
                      onOpenRace={raceId => {
                        onClose();
                        onOpenRace(raceId);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="modal-body season-modal-body">
            <AccountPanel
              user={user}
              auth={auth}
              season={season}
              onAccountDeleted={onAccountDeleted}
            />
          </div>
        )}
      </section>
    </div>
  );
}
