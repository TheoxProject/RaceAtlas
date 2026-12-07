/**
 * Discipline and race-type checklist rendered inside the floating toolbar popover.
 */
import { SPORTS, TYPES } from '../utils/constants.js';

export function DisciplineFilter({ value, onChange }) {
  const { disciplines, types } = value;

  const toggleDiscipline = code => {
    const next = disciplines.includes(code)
      ? disciplines.filter(item => item !== code)
      : [...disciplines, code];
    onChange({
      ...value,
      disciplines: next,
      types: types.filter(type => TYPES[type]?.[0].some(discipline => next.includes(discipline))),
    });
  };

  const toggleType = code => {
    const next = types.includes(code)
      ? types.filter(item => item !== code)
      : [...types, code];
    onChange({ ...value, types: next });
  };

  return (
    <div>
      <div className="check-grid" role="group" aria-label="Disciplines">
        {Object.entries(SPORTS).map(([code, label]) => (
          <label key={code} className="check-option">
            <input
              type="checkbox"
              checked={disciplines.includes(code)}
              onChange={() => toggleDiscipline(code)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {Object.entries(SPORTS)
        .filter(([code]) => disciplines.includes(code))
        .map(([sport, label]) => {
          const sportTypes = Object.entries(TYPES).filter(([, [disciplinesList]]) =>
            disciplinesList.includes(sport),
          );
          if (sportTypes.length <= 1) return null;
          return (
            <div key={sport} className="popover-section">
              <h4>Types · {label}</h4>
              <div className="check-grid">
                {sportTypes.map(([code, [, typeLabel]]) => (
                  <label key={code} className="check-option">
                    <input
                      type="checkbox"
                      checked={types.includes(code)}
                      onChange={() => toggleType(code)}
                    />
                    <span>{typeLabel}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
    </div>
  );
}
