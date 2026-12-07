/**
 * Accepted rider categories filter with OR/AND matching mode per race start.
 */

export function CategoryFilter({ value, onChange, options, optionsError, retryOptions }) {
  const toggleCategory = code => {
    const next = value.categories.includes(code)
      ? value.categories.filter(item => item !== code)
      : [...value.categories, code];
    onChange({ ...value, categories: next });
  };

  return (
    <div>
      <div className="segmented" role="group" aria-label="Mode de correspondance">
        {[
          ['or', 'Au moins une'],
          ['and', 'Toutes'],
        ].map(([operator, label]) => (
          <button
            key={operator}
            type="button"
            aria-pressed={value.category_operator === operator}
            onClick={() => onChange({ ...value, category_operator: operator })}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="hint">
        « Toutes » exige que le départ accepte chaque catégorie cochée.
      </p>

      {optionsError ? (
        <div role="alert">
          <p className="hint">Catégories indisponibles.</p>
          <button type="button" className="outline-button" onClick={retryOptions}>
            Réessayer
          </button>
        </div>
      ) : options ? (
        <div className="check-grid">
          {options.categories.map(category => (
            <label key={category.code} className="check-option">
              <input
                type="checkbox"
                checked={value.categories.includes(category.code)}
                onChange={() => toggleCategory(category.code)}
              />
              <span>{category.label}</span>
            </label>
          ))}
        </div>
      ) : (
        <p className="hint">Chargement des catégories…</p>
      )}
    </div>
  );
}
