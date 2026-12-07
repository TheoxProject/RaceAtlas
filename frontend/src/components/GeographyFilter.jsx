/**
 * Geographic filter supporting all AURA, department multi-select, and map radius search.
 */
import { DEPARTMENTS } from '../utils/constants.js';

export function GeographyFilter({
  value,
  onChange,
  chooseCenter,
  setChooseCenter,
  onClosePopover,
}) {
  const geography = value.geography;
  const center = geography.center;

  const setGeography = next => onChange({ ...value, geography: next });

  const handleModeChange = mode => {
    if (mode === 'all') {
      setChooseCenter(false);
      setGeography({ mode: 'all' });
      return;
    }
    if (mode === 'departments') {
      setChooseCenter(false);
      setGeography({
        mode: 'departments',
        departments: geography.departments?.length ? geography.departments : ['74'],
      });
      return;
    }
    if (!center) {
      setChooseCenter(true);
      onClosePopover();
      return;
    }
    setChooseCenter(false);
    setGeography({ mode: 'radius', center, radius_km: geography.radius_km || 50 });
  };

  const toggleDepartment = code => {
    const current = geography.departments || [];
    const next = current.includes(code)
      ? current.filter(item => item !== code)
      : [...current, code];
    setGeography(next.length ? { mode: 'departments', departments: next } : { mode: 'all' });
  };

  const handleCoordinateSubmit = event => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const lon = Number(formData.get('longitude'));
    const lat = Number(formData.get('latitude'));
    setGeography({
      mode: 'radius',
      center: [lon, lat],
      radius_km: geography.radius_km || 50,
    });
    setChooseCenter(false);
  };

  return (
    <div>
      <div className="segmented" role="group" aria-label="Zone géographique">
        {[
          ['all', 'AURA'],
          ['departments', 'Départements'],
          ['radius', 'Rayon'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={geography.mode === mode || (mode === 'radius' && chooseCenter)}
            onClick={() => handleModeChange(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      {geography.mode === 'departments' && (
        <div className="popover-section">
          <div className="check-grid">
            {Object.entries(DEPARTMENTS).map(([code, name]) => (
              <label key={code} className="check-option">
                <input
                  type="checkbox"
                  checked={geography.departments.includes(code)}
                  onChange={() => toggleDepartment(code)}
                />
                <span>
                  {code} · {name}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {(geography.mode === 'radius' || chooseCenter) && (
        <div className="popover-section">
          <button
            type="button"
            className="outline-button"
            onClick={() => {
              const next = !chooseCenter;
              setChooseCenter(next);
              if (next) onClosePopover();
            }}
          >
            {chooseCenter ? 'Annuler la sélection sur carte' : 'Choisir un point sur la carte'}
          </button>

          <form className="coordinate-form" onSubmit={handleCoordinateSubmit}>
            <label>
              Longitude
              <input
                name="longitude"
                type="number"
                step="any"
                min="-180"
                max="180"
                required
                defaultValue={center?.[0] ?? ''}
              />
            </label>
            <label>
              Latitude
              <input
                name="latitude"
                type="number"
                step="any"
                min="-90"
                max="90"
                required
                defaultValue={center?.[1] ?? ''}
              />
            </label>
            <button type="submit">Appliquer ce point</button>
          </form>

          {geography.mode === 'radius' && (
            <div className="popover-section">
              <label className="check-option">
                <span>Rayon : {geography.radius_km} km</span>
              </label>
              <input
                aria-label="Rayon en kilomètres"
                type="range"
                min="1"
                max="500"
                value={geography.radius_km}
                onChange={event =>
                  setGeography({
                    ...geography,
                    radius_km: Number(event.target.value),
                  })
                }
              />
            </div>
          )}
          <p className="hint">Distance calculée aux centres des communes.</p>
        </div>
      )}
    </div>
  );
}
