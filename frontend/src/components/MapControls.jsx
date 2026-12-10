/**
 * Floating bottom-left legend and bottom-right map type / relief switcher.
 */
import { MapTypeSwitcher } from './MapTypeSwitcher.jsx';
import { RaceTypeLegend } from './RaceTypeLegend.jsx';

export function MapControls({
  filters,
  mode,
  setMode,
  terrainFailed,
  basemap,
  setBasemap,
}) {
  return (
    <>
      <div className="map-bottom-left" aria-label="Légende de la carte">
        <RaceTypeLegend filters={filters} />
      </div>

      <div className="map-bottom-right-tools" aria-label="Type de carte et relief">
        <MapTypeSwitcher
          mode={mode}
          setMode={setMode}
          terrainFailed={terrainFailed}
          basemap={basemap}
          setBasemap={setBasemap}
        />
      </div>
    </>
  );
}
