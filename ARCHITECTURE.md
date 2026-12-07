# Architecture — RaceAtlas V2

Application web de découverte de courses cyclistes sur les 12 départements d'Auvergne-Rhône-Alpes (`01, 03, 07, 15, 26, 38, 42, 43, 63, 69, 73, 74`). La V1.0 reste figée sur le tag `v1.0.0`.

## Stack technique
- **Backend** : Python 3.12, Flask 3.1.2, SQLAlchemy 2.0.44, Alembic 1.17.2, `psycopg[binary]` 3.2.12, Waitress 3.0.2, `jsonschema` 4.25.1, `PyJWT` 2.15.1 + `cryptography` 51.0.1 (vérification EdDSA/JWKS Neon Auth).
- **Base de données** : PostgreSQL / Neon (aucune extension requise : fonction SQL pure `catalog_normalize` pour la recherche insensible aux accents).
- **Frontend** : React 19.2.0, Vite 7.2.2, MapLibre GL JS 5.11.0 (OpenFreeMap Liberty/Positron, IGN Géoplateforme, relief DEM Mapterhorn Terrarium), `@neon/auth` 0.8.2, Node 24+, pnpm 10.20.0.
- **Qualité & CI** : Ruff, ESLint (`--max-warnings 0`), Vitest + Testing Library, `node --test` (contrats), Pytest + Playwright Chromium, GitHub Actions (`development` / `integrated`).

## Structure des dossiers
- `raceatlas/` :
  - `__init__.py` : factory Flask, routes API catalogue/auth/saison + SPA, en-têtes de sécurité, commandes CLI `seed-demo` et `reset-db`.
  - `auth.py` : vérification EdDSA JWT/JWKS Neon Auth et contrôle same-origin sur les mutations.
  - `config.py` / `db.py` : validation de `DATABASE_URL` (`postgresql+psycopg`), config Neon Auth, sessions lecture seule `REPEATABLE READ` et sessions transactionnelles `write_session`.
  - `models.py` : 5 tables ORM (`Commune`, `Category`, `Race`, `RaceCategory`, `SavedRace`).
  - `seed.py` : jeu de démonstration réaliste AURA multi-départs.
  - `serve.py` : lanceur production Waitress avec contrôle TLS `sslmode=verify-full`.
  - `catalog/` : `constants.py`, `validation.py`, `queries.py`, `serializers.py`.
  - `season/` : `queries.py` (validation, listing, upsert PostgreSQL et suppression de `saved_race`).
- `frontend/src/` :
  - `api/` (`client.js`, `authClient.js`, `seasonClient.js`), `hooks/` (`useCatalog.js`, `useClickOutside.js`, `useAuth.js`, `useSeason.js`), `utils/` (`constants.js`, `dates.js`, `calendar.js`, `raceStyles.js`, `mapGroups.js`, `mapStyles.js`, `season.js`, `icsExport.js`).
  - `components/` : `FilterSidebar.jsx`, `PeriodSlider.jsx`, `MapTypeSwitcher.jsx`, `DisciplineFilter.jsx`, `CategoryFilter.jsx`, `GeographyFilter.jsx`, `MapView.jsx`, `MapControls.jsx`, `RaceTypeLegend.jsx`, `CalendarView.jsx`, `RaceDrawer.jsx`, `RaceDetail.jsx`, `AuthModal.jsx`, `SeasonModal.jsx`.
  - `styles/` : CSS natif modulaire (`tokens.css`, `base.css`, `toolbar.css`, `map.css`, `drawer.css`, `calendar.css`, `modals.css`).
- `migrations/` : `0001_v2_race_starts_schema.py`, `0002_extend_race_types.py`, `0003_saved_race_table.py`.
- `contracts/` & `tests/` : `openapi.json`, `catalog.schema.json`, `catalog-options.schema.json`, `season.schema.json`, tests contrats Node et tests Pytest / Playwright.

## Schéma de base de données (5 tables)
1. **`commune`** : `id`, `insee_code`, `name`, `department` (contrainte 12 départements AURA), `longitude`, `latitude` (paire nullable pour localisations à confirmer).
2. **`category`** : `code`, `label`, `sort_order`.
3. **`race`** (**1 ligne = 1 départ**) : `id`, `name`, `event_name` (regroupement optionnel de plusieurs départs d'une même manifestation), `race_date`, `start_time` (nullable), `discipline`, `race_type`, `organizer`, `commune_id` (FK vers `commune.id`), `status` (`scheduled|cancelled|postponed`), `source_url`.
4. **`race_category`** : table de jointure `(race_id, category_code)` avec `ON DELETE CASCADE`.
5. **`saved_race`** : `(user_id, race_id)` (PK composite, FK `race.id ON DELETE CASCADE`), `status` (`interested|planned|registered|completed`), `note` (max 500 car.), `created_at`, `updated_at`.

## Routes HTTP
- `GET /` et `GET /assets/<filename>` : interface React plein écran compilée.
- `GET /api/health/live` et `GET /api/health/ready` : sondes de disponibilité.
- `GET /api/v1/catalog/options` : référentiel des catégories, disciplines, types et départements AURA.
- `GET /api/v1/races` : sélection filtrée (période, disciplines/types, catégories `OR`/`AND` par départ, recherche normalisée, départements ou rayon Haversine sur centres de communes), triée par `(race_date, start_time, id)`.
- `GET /api/v1/races/<race_id>` : fiche détaillée d'un départ.
- `GET /api/v1/auth/config` : configuration publique Neon Auth (`enabled`, `base_url`, fournisseurs).
- `GET /api/v1/me/season` : liste authentifiée (Bearer JWT EdDSA) des départs sauvegardés et compteurs par statut.
- `PUT /api/v1/me/season/<race_id>` : ajout ou mise à jour du statut/note d'un départ dans « Ma saison ».
- `DELETE /api/v1/me/season/<race_id>` : suppression idempotente d'un départ de « Ma saison ».
