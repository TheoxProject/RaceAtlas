/**
 * Collapsible legend explaining race-type icons and discipline-grouped colors on the map.
 */
import { useRef, useState } from 'react';
import { useClickOutside } from '../hooks/useClickOutside.js';
import { disciplineMixedStyle, legendGroups, neutralStyle } from '../utils/raceStyles.js';
import { RaceTypeIcon } from './RaceTypeIcon.jsx';

export function RaceTypeLegend({ filters }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);

  useClickOutside(anchorRef, open, () => setOpen(false));

  const groups = legendGroups(filters);
  const sampleMixed = disciplineMixedStyle(groups[0]?.discipline || 'road');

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
        <div className="legend-card" role="dialog" aria-label="Légende des types de course">
          {groups.map(group => (
            <section key={group.discipline} className="legend-group">
              <h4>{group.label}</h4>
              <ul className="legend-list">
                {group.items.map(item => (
                  <li key={item.key} className="legend-item">
                    <span
                      className="legend-icon"
                      style={{ '--race-type-color': item.color }}
                      aria-hidden="true"
                    >
                      <RaceTypeIcon name={item.icon} size={12} />
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <ul className="legend-list legend-footer">
            <li className="legend-item">
              <span
                className="legend-icon is-mixed"
                style={{ '--race-type-color': sampleMixed.color }}
                aria-hidden="true"
              >
                <RaceTypeIcon name={sampleMixed.icon} size={12} />
              </span>
              <span>Plusieurs types (même discipline)</span>
            </li>
            <li className="legend-item">
              <span
                className="legend-icon"
                style={{ '--race-type-color': neutralStyle.color }}
                aria-hidden="true"
              >
                <RaceTypeIcon name={neutralStyle.icon} size={12} />
              </span>
              <span>Plusieurs disciplines</span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
