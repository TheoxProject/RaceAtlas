/**
 * Top-level RaceAtlas V2 application composing full-screen map, toolbar, calendar, and drawer.
 */
import { useState } from 'react';
import { CalendarView } from './components/CalendarView.jsx';
import { FloatingToolbar } from './components/FloatingToolbar.jsx';
import { MapControls } from './components/MapControls.jsx';
import { MapView } from './components/MapView.jsx';
import { RaceDrawer } from './components/RaceDrawer.jsx';
import { useCatalog } from './hooks/useCatalog.js';
import { projectCalendar, selectCalendarMonth } from './utils/calendar.js';
import { formatDate } from './utils/dates.js';

const EMPTY_LIST = [];

export function App() {
  const {
    period,
    setPeriod,
    filters,
    setFilters,
    options,
    optionsError,
    retryOptions,
    state,
    refresh,
    hasCustomFilters,
    resetFilters,
  } = useCatalog();

  const [view, setView] = useState('map');
  const [mode, setMode] = useState('altitude');
  const [terrainFailed, setTerrainFailed] = useState(false);
  const [chooseCenter, setChooseCenter] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState(null);
  const [scopedIds, setScopedIds] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const data = state.data;
  const items = data?.items || EMPTY_LIST;
  const unlocatedItems = data?.unlocated_items || EMPTY_LIST;
  const allKnownRaces = [...items, ...unlocatedItems];
  const visibleRaces = scopedIds
    ? allKnownRaces.filter(race => scopedIds.includes(race.id))
    : items;
  const selectedRace = allKnownRaces.find(race => race.id === selectedId) || null;
  const calendar = projectCalendar(period, data);

  const handleSelectCommune = (ids, communeName) => {
    setDrawerTitle(communeName ? `Départs à ${communeName}` : 'Départs de la commune');
    setScopedIds(ids);
    setSelectedId(ids.length === 1 ? ids[0] : null);
    setDrawerOpen(true);
  };

  const handleSelectDay = day => {
    setDrawerTitle(formatDate(day.date));
    setScopedIds(day.items.map(race => race.id));
    setSelectedId(null);
    setDrawerOpen(true);
  };

  const handleSelectCalendarRace = (race, day) => {
    setDrawerTitle(formatDate(day.date));
    setScopedIds(day.items.map(item => item.id));
    setSelectedId(race.id);
    setDrawerOpen(true);
  };

  const handleSelectCandidates = candidates => {
    setDrawerTitle('Localisations à confirmer');
    setScopedIds(candidates.map(race => race.id));
    setSelectedId(null);
    setDrawerOpen(true);
  };

  const handleToggleDrawer = () => {
    if (drawerOpen && !scopedIds) {
      setDrawerOpen(false);
      return;
    }
    setDrawerTitle('Tous les départs');
    setScopedIds(null);
    setSelectedId(null);
    setDrawerOpen(true);
  };

  const handleSwitchView = nextView => {
    if (nextView === 'calendar') {
      setPeriod(selectCalendarMonth);
    }
    setView(nextView);
  };

  const handlePickCenter = point => {
    setFilters(current => ({
      ...current,
      geography: {
        mode: 'radius',
        center: point,
        radius_km: current.geography.radius_km || 50,
      },
    }));
    setChooseCenter(false);
  };

  const handleReset = () => {
    resetFilters();
    setChooseCenter(false);
    setScopedIds(null);
    setSelectedId(null);
  };

  return (
    <main className="atlas-shell">
      <FloatingToolbar
        period={period}
        setPeriod={setPeriod}
        filters={filters}
        setFilters={setFilters}
        options={options}
        optionsError={optionsError}
        retryOptions={retryOptions}
        chooseCenter={chooseCenter}
        setChooseCenter={next => {
          setChooseCenter(next);
          if (next) setView('map');
        }}
        view={view}
        onSwitchView={handleSwitchView}
        status={state.status}
        total={data?.total ?? 0}
        hasCustomFilters={hasCustomFilters}
        onReset={handleReset}
      />

      <div className="map-layer" hidden={view !== 'map'}>
        <MapView
          visible={view === 'map'}
          races={items}
          mode={mode}
          setMode={setMode}
          onReliefError={setTerrainFailed}
          onSelectCommune={handleSelectCommune}
          chooseCenter={chooseCenter}
          onPickCenter={handlePickCenter}
        />

        {view === 'map' && (
          <MapControls
            mode={mode}
            setMode={setMode}
            terrainFailed={terrainFailed}
            drawerOpen={drawerOpen}
            onToggleDrawer={handleToggleDrawer}
            total={data?.total ?? 0}
            onRefresh={refresh}
          />
        )}

        {chooseCenter && (
          <div className="center-banner" role="status">
            Cliquez sur la carte pour choisir le centre de recherche.
          </div>
        )}
      </div>

      {view === 'calendar' && (
        <CalendarView
          period={period}
          setPeriod={setPeriod}
          projection={calendar}
          status={state.status}
          onSelectDay={handleSelectDay}
          onSelectRace={handleSelectCalendarRace}
          onSelectCandidates={handleSelectCandidates}
        />
      )}

      {state.status === 'error' && (
        <div className="status-card" role="alert">
          <h2>Service temporairement indisponible.</h2>
          <p>Vos filtres sont conservés. Réessayez dans quelques instants.</p>
          <button type="button" onClick={refresh}>
            Réessayer
          </button>
        </div>
      )}

      {state.status === 'ready' && data.total === 0 && (
        <div className="status-card">
          <h2>Aucun départ trouvé</h2>
          <p>
            Essayez une autre période ou élargissez vos filtres.
            {data.unlocated_count > 0 && ' Des localisations restent à confirmer.'}
          </p>
          {hasCustomFilters && (
            <button type="button" onClick={handleReset}>
              Réinitialiser les filtres
            </button>
          )}
        </div>
      )}

      <RaceDrawer
        open={drawerOpen && state.status === 'ready'}
        title={drawerTitle}
        races={visibleRaces}
        unlocatedRaces={scopedIds ? [] : unlocatedItems}
        selectedRace={selectedRace}
        onSelectRace={setSelectedId}
        onBack={() => setSelectedId(null)}
        onClose={() => setDrawerOpen(false)}
      />
    </main>
  );
}
