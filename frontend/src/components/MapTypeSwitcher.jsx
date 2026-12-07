/**
 * Bottom-right map type switcher combining 2.5D/3D relief mode and keyless basemaps.
 */
import { useRef, useState } from 'react';
import { useClickOutside } from '../hooks/useClickOutside.js';
import { getMapStyle, MAP_STYLES } from '../utils/mapStyles.js';

export function MapTypeSwitcher({
  mode,
  setMode,
  terrainFailed,
  basemap,
  setBasemap,
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);

  useClickOutside(anchorRef, open, () => setOpen(false));

  const currentStyle = getMapStyle(basemap);

  return (
    <div className="map-type-anchor" ref={anchorRef}>
      {open && (
        <div
          className="map-type-popover"
          role="dialog"
          aria-label="Type de carte et relief"
        >
          <div className="map-type-section">
            <div className="map-type-heading">Relief</div>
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
          </div>

          <div className="map-type-section">
            <div className="map-type-heading">Fond de carte</div>
            <div className="basemap-grid" role="group" aria-label="Fond de carte">
              {MAP_STYLES.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="basemap-option"
                  aria-pressed={basemap === item.id}
                  onClick={() => setBasemap(item.id)}
                >
                  <span
                    className={`map-type-thumb ${item.previewClass}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="map-type-trigger"
        aria-expanded={open}
        aria-label="Type de carte"
        onClick={() => setOpen(value => !value)}
      >
        <span
          className={`map-type-thumb ${currentStyle.previewClass}`}
          aria-hidden="true"
        />
        <span className="map-type-meta">
          <small>Carte</small>
          <strong>
            {currentStyle.label} · {mode === 'summit' ? '3D' : '2,5D'}
          </strong>
        </span>
      </button>
    </div>
  );
}
