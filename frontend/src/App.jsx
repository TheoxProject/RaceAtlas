/**
 * Top-level RaceAtlas V2 application composing full-screen map, retractable left panel, period slider, calendar, drawer, Neon Auth, and My Season modal.
 */
import { useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal.jsx';
import { CalendarView } from './components/CalendarView.jsx';
import { FilterSidebar } from './components/FilterSidebar.jsx';
import { MapControls } from './components/MapControls.jsx';
import { MapView } from './components/MapView.jsx';
import { PeriodSlider } from './components/PeriodSlider.jsx';
import { RaceDrawer } from './components/RaceDrawer.jsx';
import { SeasonModal } from './components/SeasonModal.jsx';
import { useAuth } from './hooks/useAuth.js';
import { useCatalog } from './hooks/useCatalog.js';
import { useSeason } from './hooks/useSeason.js';
import { projectCalendar, selectCalendarMonth } from './utils/calendar.js';
import { formatDate } from './utils/dates.js';
import { DEFAULT_BASEMAP } from './utils/mapStyles.js';
import { userInitials } from './utils/season.js';

const EMPTY_LIST = [];

function isDesktopViewport() {
  return typeof window === 'undefined' || window.innerWidth >= 768;
}

function AccountIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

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

  const auth = useAuth();
  const season = useSeason(auth);

  const [view, setView] = useState('map');
  const [mode, setMode] = useState('altitude');
  const [basemap, setBasemap] = useState(DEFAULT_BASEMAP);
  const [terrainFailed, setTerrainFailed] = useState(false);
  const [chooseCenter, setChooseCenter] = useState(false);
  const [panelOpen, setPanelOpen] = useState(isDesktopViewport);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState(null);
  const [scopedIds, setScopedIds] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [seasonModalOpen, setSeasonModalOpen] = useState(false);
  const [openSeasonAfterAuth, setOpenSeasonAfterAuth] = useState(false);

  const activeSavedOnly = auth.isAuthenticated && savedOnly;
  const data = state.data;

  const { displayedItems, displayedUnlocatedItems, displayData } = useMemo(() => {
    const rawItems = data?.items || EMPTY_LIST;
    const rawUnlocated = data?.unlocated_items || EMPTY_LIST;
    if (!data) {
      return {
        displayedItems: rawItems,
        displayedUnlocatedItems: rawUnlocated,
        displayData: null,
      };
    }
    if (!activeSavedOnly) {
      return {
        displayedItems: rawItems,
        displayedUnlocatedItems: rawUnlocated,
        displayData: data,
      };
    }
    const nextItems = rawItems.filter(race => season.savedIds.has(race.id));
    const nextUnlocated = rawUnlocated.filter(race => season.savedIds.has(race.id));
    return {
      displayedItems: nextItems,
      displayedUnlocatedItems: nextUnlocated,
      displayData: {
        ...data,
        items: nextItems,
        unlocated_items: nextUnlocated,
        unlocated_count: nextUnlocated.length,
        total: nextItems.length + nextUnlocated.length,
      },
    };
  }, [data, activeSavedOnly, season.savedIds]);

  const allKnownRaces = useMemo(() => {
    const byId = new Map();
    for (const race of [...displayedItems, ...displayedUnlocatedItems]) {
      byId.set(race.id, race);
    }
    for (const item of season.items) {
      if (item.race && !byId.has(item.race.id)) {
        byId.set(item.race.id, item.race);
      }
    }
    return [...byId.values()];
  }, [displayedItems, displayedUnlocatedItems, season.items]);

  const visibleRaces = scopedIds
    ? allKnownRaces.filter(race => scopedIds.includes(race.id))
    : displayedItems;
  const selectedRace = allKnownRaces.find(race => race.id === selectedId) || null;
  const calendar = projectCalendar(period, displayData);
  const effectiveCustomFilters = hasCustomFilters || activeSavedOnly;
  const displayTotal = displayData?.total ?? 0;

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
      setPanelOpen(false);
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
    if (isDesktopViewport()) {
      setPanelOpen(true);
    }
  };

  const handleReset = () => {
    resetFilters();
    setSavedOnly(false);
    setChooseCenter(false);
    setScopedIds(null);
    setSelectedId(null);
  };

  const handleAccountButton = () => {
    if (auth.isAuthenticated) {
      setSeasonModalOpen(true);
      return;
    }
    season.setPendingSaveRaceId(null);
    setOpenSeasonAfterAuth(true);
    setAuthModalOpen(true);
  };

  const handleQuickToggleSave = async raceId => {
    if (!auth.isAuthenticated) {
      season.setPendingSaveRaceId(raceId);
      setOpenSeasonAfterAuth(false);
      setAuthModalOpen(true);
      return;
    }
    try {
      if (season.savedIds.has(raceId)) {
        await season.removeRace(raceId);
      } else {
        await season.saveRace(raceId, { status: 'interested' });
      }
    } catch {
      /* Error feedback is handled on detailed controls or season refresh. */
    }
  };

  const handleSaveRace = async (raceId, payload) => {
    if (!auth.isAuthenticated) {
      season.setPendingSaveRaceId(raceId);
      setOpenSeasonAfterAuth(false);
      setAuthModalOpen(true);
      return null;
    }
    return season.saveRace(raceId, payload);
  };

  const handleAuthenticated = async () => {
    if (season.pendingSaveRaceId) {
      try {
        await season.consumePendingSave();
      } catch {
        /* Ignored; user can retry from race detail. */
      }
    }
    if (openSeasonAfterAuth) {
      setOpenSeasonAfterAuth(false);
      setSeasonModalOpen(true);
    }
  };

  const handleSignOut = async () => {
    await auth.signOut();
    setSavedOnly(false);
    setSeasonModalOpen(false);
  };

  const handleOpenSavedRace = raceId => {
    setDrawerTitle('Ma saison');
    setScopedIds([raceId]);
    setSelectedId(raceId);
    setDrawerOpen(true);
  };

  return (
    <main className="atlas-shell">
      <header className="atlas-hud" aria-label="Navigation et filtres des courses">
        <div className="hud-left">
          <FilterSidebar
            open={panelOpen}
            onToggleOpen={setPanelOpen}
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
            status={state.status}
            total={displayTotal}
            hasCustomFilters={effectiveCustomFilters}
            onReset={handleReset}
            onRefresh={refresh}
            isAuthenticated={auth.isAuthenticated}
            savedOnly={activeSavedOnly}
            onToggleSavedOnly={setSavedOnly}
            savedCount={season.total}
          />
        </div>

        <div className="hud-center">
          <PeriodSlider period={period} setPeriod={setPeriod} />
        </div>

        <div className="hud-right">
          <div className="hud-view-card">
            <div className="segmented" role="group" aria-label="Vue des courses">
              {[
                ['map', 'Carte'],
                ['calendar', 'Calendrier'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => handleSwitchView(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="hud-list-btn"
              aria-expanded={drawerOpen}
              onClick={handleToggleDrawer}
            >
              Liste <span className="hud-list-badge">{displayTotal}</span>
            </button>

            <button
              type="button"
              className={`hud-account-btn ${auth.isAuthenticated ? 'is-authenticated' : ''}`}
              aria-label={auth.isAuthenticated ? 'Ma saison et compte' : 'Connexion et Ma saison'}
              title={auth.isAuthenticated ? 'Ma saison' : 'Se connecter pour accéder à Ma saison'}
              aria-expanded={auth.isAuthenticated ? seasonModalOpen : authModalOpen}
              onClick={handleAccountButton}
            >
              {auth.isAuthenticated ? (
                <>
                  <span className="hud-account-initials" aria-hidden="true">
                    {userInitials(auth.user)}
                  </span>
                  {season.total > 0 && <span className="hud-list-badge">{season.total}</span>}
                </>
              ) : (
                <AccountIcon />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="map-layer" hidden={view !== 'map'}>
        <MapView
          visible={view === 'map'}
          races={displayedItems}
          savedIds={season.savedIds}
          mode={mode}
          setMode={setMode}
          basemap={basemap}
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
            basemap={basemap}
            setBasemap={setBasemap}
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
          savedIds={season.savedIds}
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

      {state.status === 'ready' && displayTotal === 0 && (
        <div className="status-card">
          <h2>Aucun départ trouvé</h2>
          <p>
            Essayez une autre période ou élargissez vos filtres.
            {(displayData?.unlocated_count ?? 0) > 0 && ' Des localisations restent à confirmer.'}
          </p>
          {effectiveCustomFilters && (
            <button type="button" onClick={handleReset}>
              Réinitialiser les filtres
            </button>
          )}
        </div>
      )}

      <RaceDrawer
        open={drawerOpen && (state.status === 'ready' || Boolean(selectedRace))}
        title={drawerTitle}
        races={visibleRaces}
        unlocatedRaces={scopedIds ? [] : displayedUnlocatedItems}
        selectedRace={selectedRace}
        savedByRaceId={season.savedByRaceId}
        savingIds={season.savingIds}
        onQuickToggleSave={handleQuickToggleSave}
        onSaveRace={handleSaveRace}
        onRemoveRace={auth.isAuthenticated ? season.removeRace : undefined}
        onSelectRace={setSelectedId}
        onBack={() => setSelectedId(null)}
        onClose={() => setDrawerOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          season.setPendingSaveRaceId(null);
          setOpenSeasonAfterAuth(false);
        }}
        auth={auth}
        pendingRacePrompt={Boolean(season.pendingSaveRaceId)}
        onAuthenticated={handleAuthenticated}
      />

      <SeasonModal
        open={seasonModalOpen && auth.isAuthenticated}
        onClose={() => setSeasonModalOpen(false)}
        user={auth.user}
        season={season}
        onSignOut={handleSignOut}
        onOpenRace={handleOpenSavedRace}
      />
    </main>
  );
}
