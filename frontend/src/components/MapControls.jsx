/**
 * Floating bottom-left map controls for 2.5D/3D relief, legend, drawer toggle, and refresh.
 */
import { RaceTypeLegend } from './RaceTypeLegend.jsx';

export function MapControls({
  mode,
  setMode,
  terrainFailed,
  drawerOpen,
  onToggleDrawer,
  total,
  onRefresh,
}) {
  return (
    <div className="map-bottom-bar" aria-label="Contrôles de la carte">
      <div className="terrain-switch" role="group" aria-label="Relief de la carte">
        <button
          type="button"
          aria-pressed={mode === 'altitude'}
          onClick={() => setMode('altitude')}
        >
          △ Altitude <small>2,5D</small>
        </button>
        <button
          type="button"
          disabled={terrainFailed}
          aria-pressed={mode === 'summit'}
          onClick={() => setMode('summit')}
        >
          ▲ Summit <small>3D</small>
        </button>
      </div>

      <RaceTypeLegend />

      <button
        type="button"
        className="map-action-btn"
        aria-expanded={drawerOpen}
        onClick={onToggleDrawer}
      >
        Liste ({total})
      </button>

      <button
        type="button"
        className="map-action-btn"
        aria-label="Actualiser les courses"
        onClick={onRefresh}
      >
        ↻
      </button>
    </div>
  );
}
