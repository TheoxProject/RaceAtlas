/**
 * Retractable left floating sidebar housing search, collapsible filter accordions, and actions.
 */
import { useState } from 'react';
import { CategoryFilter } from './CategoryFilter.jsx';
import { DisciplineFilter } from './DisciplineFilter.jsx';
import { GeographyFilter } from './GeographyFilter.jsx';

function geographyBadge(geography) {
  if (geography.mode === 'departments') {
    return `Dépt. (${geography.departments.length})`;
  }
  if (geography.mode === 'radius') {
    return `Rayon ${geography.radius_km} km`;
  }
  return null;
}

export function FilterSidebar({
  open,
  onToggleOpen,
  filters,
  setFilters,
  options,
  optionsError,
  retryOptions,
  chooseCenter,
  setChooseCenter,
  status,
  total,
  hasCustomFilters,
  onReset,
  onRefresh,
  isAuthenticated = false,
  savedOnly = false,
  onToggleSavedOnly,
  savedCount = 0,
}) {
  const [openSections, setOpenSections] = useState({
    disciplines: true,
    categories: false,
    geography: false,
  });

  const toggleSection = key =>
    setOpenSections(current => ({ ...current, [key]: !current[key] }));

  const disciplineBadge = filters.disciplines.length + filters.types.length || null;
  const categoryBadge = filters.categories.length || null;
  const zoneLabel = geographyBadge(filters.geography);
  const activeFilterCount =
    (filters.query.trim() ? 1 : 0) +
    filters.disciplines.length +
    filters.types.length +
    filters.categories.length +
    (filters.geography.mode !== 'all' ? 1 : 0) +
    (isAuthenticated && savedOnly ? 1 : 0);

  if (!open) {
    return (
      <div className="filter-collapsed-pill">
        <a href="/" className="brand" aria-label="RaceAtlas, accueil">
          <span className="brand-mark" aria-hidden="true">
            ↗
          </span>
          <span>
            Race<span className="brand-accent">Atlas</span>
          </span>
        </a>

        <button
          type="button"
          className="filter-open-btn"
          aria-expanded={false}
          onClick={() => onToggleOpen(true)}
        >
          <span>Filtres</span>
          {activeFilterCount > 0 && (
            <span className="filter-pill-badge">{activeFilterCount}</span>
          )}
          <span className="filter-open-chevron" aria-hidden="true">
            ›
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside className="filter-sidebar" aria-label="Recherche et filtres des courses">
      <div className="filter-sidebar-header">
        <a href="/" className="brand" aria-label="RaceAtlas, accueil">
          <span className="brand-mark" aria-hidden="true">
            ↗
          </span>
          <span>
            Race<span className="brand-accent">Atlas</span>
          </span>
        </a>

        <button
          type="button"
          className="text-button collapse-btn"
          aria-label="Réduire les filtres"
          aria-expanded={true}
          onClick={() => onToggleOpen(false)}
        >
          ‹ Réduire
        </button>
      </div>

      <div className="filter-sidebar-body">
        <div className="sidebar-search">
          <label className="visually-hidden" htmlFor="race-search-input">
            Rechercher une course, commune ou club
          </label>
          <input
            id="race-search-input"
            type="search"
            placeholder="Course, commune ou club…"
            maxLength={200}
            value={filters.query}
            onChange={event => setFilters({ ...filters, query: event.target.value })}
          />
        </div>

        {isAuthenticated && (
          <button
            type="button"
            className="saved-only-toggle"
            aria-pressed={savedOnly}
            onClick={() => onToggleSavedOnly?.(!savedOnly)}
          >
            <span>
              <span aria-hidden="true">★ </span>Ma saison uniquement
            </span>
            <span className="filter-pill-badge">{savedCount}</span>
          </button>
        )}

        <section className="filter-accordion">
          <button
            type="button"
            className="accordion-trigger"
            aria-expanded={openSections.disciplines}
            onClick={() => toggleSection('disciplines')}
          >
            <span className="accordion-title">
              <span>Disciplines</span>
              {disciplineBadge !== null && (
                <span className="filter-pill-badge">{disciplineBadge}</span>
              )}
            </span>
            <span aria-hidden="true">{openSections.disciplines ? '▾' : '▸'}</span>
          </button>
          {openSections.disciplines && (
            <div className="accordion-body">
              <DisciplineFilter value={filters} onChange={setFilters} />
            </div>
          )}
        </section>

        <section className="filter-accordion">
          <button
            type="button"
            className="accordion-trigger"
            aria-expanded={openSections.categories}
            onClick={() => toggleSection('categories')}
          >
            <span className="accordion-title">
              <span>Catégories</span>
              {categoryBadge !== null && (
                <span className="filter-pill-badge">{categoryBadge}</span>
              )}
            </span>
            <span aria-hidden="true">{openSections.categories ? '▾' : '▸'}</span>
          </button>
          {openSections.categories && (
            <div className="accordion-body">
              <CategoryFilter
                value={filters}
                onChange={setFilters}
                options={options}
                optionsError={optionsError}
                retryOptions={retryOptions}
              />
            </div>
          )}
        </section>

        <section className="filter-accordion">
          <button
            type="button"
            className="accordion-trigger"
            aria-expanded={openSections.geography}
            onClick={() => toggleSection('geography')}
          >
            <span className="accordion-title">
              <span>Zone · AURA</span>
              {(zoneLabel || chooseCenter) && (
                <span className="zone-active-badge">
                  {chooseCenter ? 'Point…' : zoneLabel}
                </span>
              )}
            </span>
            <span aria-hidden="true">{openSections.geography ? '▾' : '▸'}</span>
          </button>
          {openSections.geography && (
            <div className="accordion-body">
              <GeographyFilter
                value={filters}
                onChange={setFilters}
                chooseCenter={chooseCenter}
                setChooseCenter={setChooseCenter}
                onClosePopover={() => onToggleOpen(false)}
              />
            </div>
          )}
        </section>
      </div>

      <div className="filter-sidebar-footer">
        <span className="count-pill" aria-live="polite">
          {status === 'loading' ? (
            'Chargement…'
          ) : status === 'error' ? (
            'Indisponible'
          ) : (
            <>
              <strong>{total}</strong> départ{total !== 1 && 's'}
            </>
          )}
        </span>

        <div className="footer-actions">
          <button
            type="button"
            className="icon-action-btn"
            aria-label="Actualiser les courses"
            title="Actualiser les courses"
            onClick={onRefresh}
          >
            ↻
          </button>
          {hasCustomFilters && (
            <button type="button" className="reset-pill" onClick={onReset}>
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      <div className="mobile-apply-bar">
        <button
          type="button"
          className="mobile-apply-btn"
          onClick={() => onToggleOpen(false)}
        >
          Voir les {total} départ{total !== 1 ? 's' : ''}
        </button>
      </div>
    </aside>
  );
}
