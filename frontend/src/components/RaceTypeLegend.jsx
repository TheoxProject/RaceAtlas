/**
 * Collapsible color legend explaining race-type map marker colors.
 */
import { useRef, useState } from 'react';
import { useClickOutside } from '../hooks/useClickOutside.js';
import { neutralStyle, raceStyles } from '../utils/raceStyles.js';

export function RaceTypeLegend() {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);

  useClickOutside(anchorRef, open, () => setOpen(false));

  const legendItems = raceStyles.filter(item => item.id !== neutralStyle.id);

  return (
    <div className="legend-anchor" ref={anchorRef}>
      <button
        type="button"
        className="map-action-btn"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        Légende
      </button>

      {open && (
        <div className="legend-card" role="dialog" aria-label="Couleurs des types de course">
          <ul className="legend-list">
            {legendItems.map(item => (
              <li key={item.key} className="legend-item">
                <span
                  className="legend-swatch"
                  style={{ '--race-type-color': item.color }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </li>
            ))}
            <li className="legend-item">
              <span
                className="legend-swatch"
                style={{ '--race-type-color': neutralStyle.color }}
                aria-hidden="true"
              />
              <span>Plusieurs types</span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
