/**
 * Floating top navigation and filter bar rendered over the full-screen map.
 */
import { useState } from 'react';
import { MONTHS } from '../utils/constants.js';
import { CategoryFilter } from './CategoryFilter.jsx';
import { DisciplineFilter } from './DisciplineFilter.jsx';
import { FilterPopover } from './FilterPopover.jsx';
import { GeographyFilter } from './GeographyFilter.jsx';
import { PeriodFilter } from './PeriodFilter.jsx';

function periodSummary(period) {
  if (period.mode === 'month') {
    return `${MONTHS[period.month - 1]} ${period.year}`;
  }
  if (period.mode === 'week') {
    return `Sem. ${period.week} · ${period.isoYear ?? period.year}`;
  }
  return `Année ${period.year}`;
}

function geographyLabel(geography) {
  if (geography.mode === 'departments') {
    return `Dépt. (${geography.departments.length})`;
  }
  if (geography.mode === 'radius') {
    return `Rayon ${geography.radius_km} km`;
  }
  return 'Zone · AURA';
}

export function FloatingToolbar({
  period,
  setPeriod,
  filters,
  setFilters,
  options,
  optionsError,
  retryOptions,
  chooseCenter,
  setChooseCenter,
  view,
  onSwitchView,
  status,
  total,
  hasCustomFilters,
  onReset,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const toggleMenu = name => setOpenMenu(current => (current === name ? null : name));
  const closeMenu = () => setOpenMenu(null);

  const disciplineBadge =
    filters.disciplines.length + filters.types.length || null;
  const categoryBadge = filters.categories.length || null;
  const zoneActive = filters.geography.mode !== 'all' || chooseCenter;

  return (
    <header className="floating-toolbar" aria-label="Navigation et filtres des courses">
      <a href="/" className="brand" aria-label="RaceAtlas, accueil">
        <span className="brand-mark" aria-hidden="true">
          ↗
        </span>
        <span>
          Race<span className="brand-accent">Atlas</span>
        </span>
      </a>

      <div className="toolbar-search">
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

      <div className="toolbar-pills">
        <FilterPopover
          label={periodSummary(period)}
          title="Période"
          isOpen={openMenu === 'period'}
          onToggle={() => toggleMenu('period')}
          onClose={closeMenu}
        >
          <PeriodFilter period={period} setPeriod={setPeriod} />
        </FilterPopover>

        <FilterPopover
          label="Disciplines"
          badge={disciplineBadge}
          active={Boolean(disciplineBadge)}
          title="Disciplines et types"
          isOpen={openMenu === 'discipline'}
          onToggle={() => toggleMenu('discipline')}
          onClose={closeMenu}
        >
          <DisciplineFilter value={filters} onChange={setFilters} />
        </FilterPopover>

        <FilterPopover
          label="Catégories"
          badge={categoryBadge}
          active={Boolean(categoryBadge)}
          title="Catégories acceptées"
          isOpen={openMenu === 'categories'}
          onToggle={() => toggleMenu('categories')}
          onClose={closeMenu}
        >
          <CategoryFilter
            value={filters}
            onChange={setFilters}
            options={options}
            optionsError={optionsError}
            retryOptions={retryOptions}
          />
        </FilterPopover>

        <FilterPopover
          label={geographyLabel(filters.geography)}
          active={zoneActive}
          title="Zone géographique"
          isOpen={openMenu === 'geography'}
          onToggle={() => toggleMenu('geography')}
          onClose={closeMenu}
        >
          <GeographyFilter
            value={filters}
            onChange={setFilters}
            chooseCenter={chooseCenter}
            setChooseCenter={setChooseCenter}
            onClosePopover={closeMenu}
          />
        </FilterPopover>
      </div>

      <div className="toolbar-right">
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

        {hasCustomFilters && (
          <button type="button" className="reset-pill" onClick={onReset}>
            Réinitialiser
          </button>
        )}

        <div className="segmented" role="group" aria-label="Vue des courses">
          {[
            ['map', 'Carte'],
            ['calendar', 'Calendrier'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => onSwitchView(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
