# Architecture — RaceAtlas (V1.0)

Application web de découverte et de planification de courses cyclistes sur les 12 départements d'Auvergne-Rhône-Alpes (AURA).

## Stack technique
- **Backend** : Python 3.12, Flask 3.1.2, SQLAlchemy 2.0.44, Alembic 1.17.2, `psycopg[binary]` 3.2.12, Waitress 3.0.2, `jsonschema` 4.25.1, `argon2-cffi` 25.1.0, `resend` 2.53.2 (`requests` transitif).
- **Base de données** : PostgreSQL 17.11 (aucune extension requise : normalisation d'accents `catalog_normalize` et triggers de révision en SQL/PLpgSQL purs).
- **Frontend** : React 19.2.0, Vite 7.2.2, MapLibre GL JS 5.11.0 (fonds OpenFreeMap Liberty + relief DEM Mapterhorn Terrarium), Node 24, pnpm 10.20.0.
- **Qualité & Exploitation** : Ruff, ESLint (`--max-warnings 0`), Vitest + Testing Library/jsdom, `node --test` (contrats), Pytest + Playwright Chromium, GitHub Actions (`development` / `integrated`), cible Render Free + Neon Free (`ops/render.yaml`).

## Structure des dossiers
- `raceatlas/` : cœur Flask — `__init__.py` (app factory + routes publiques/santé/SPA), `config.py`, `serve.py` (lanceur production Waitress + contrôle TLS), `models.py` (29 tables ORM), `seed.py`, `serialization.py`, `changes.py`.
  - `catalog/` : validation JSON Schema (`validation.py`), sélection MVCC paginée (`selection.py`), curseur (`cursor.py`), couverture (`coverage.py`).
  - `auth/` : sessions & Argon2id (`__init__.py`, `passwords.py`, `new_passwords.py`), flux confirmation/reset (`flows.py`, `flow_limits.py`, `dispatch.py`), HTTP/CSRF/rate-limit (`http.py`, `http_settings.py`, `csrf.py`, `admission.py`, `sessions_http.py`, `email_http.py`).
  - `email/` : configuration stricte (`config.py`), templates (`templates.py`), providers (`DevelopmentEmailProvider`, `ResendEmailProvider` borné).
  - `ffc/` & `sync/` : parseur HTML offline strict, projection détachée, import auditable avec verrou consultatif PostgreSQL, empreintes, géocodage caché (`geocoding.py`).
  - `planning*.py`, `calendar_store.py`, `notifications*.py` : favoris par liste d'engagement, export ICS pur all-day, notifications internes par compte.
- `frontend/src/` : SPA React (`App.jsx`, `MapView.jsx`, `Calendar.jsx`, `Filters.jsx`, `RaceDetails.jsx`, `AccountPanel.jsx`, `SeasonPanel.jsx`, `NotificationsPanel.jsx`, contrôleur d'état `privateAccount.js`/`useAccount.js`, tests unitaires).
- `migrations/` : 11 révisions Alembic (schéma, contraintes CHECK, triggers `catalog_bump_revision`, fonction `catalog_normalize`).
- `contracts/` & `fixtures/` : OpenAPI + JSON Schema (8 fichiers) et jeux synthétiques (`catalog.v1.json`, `fixtures/ffc/`).
- `tests/` : `tests/contracts/` (Node) et `tests/backend/` (Pytest API, PostgreSQL, E2E Playwright).
- `ops/` & `docs/` : `build.sh`, `render.yaml`, `ci_selection.py`, preuves de sauvegarde (`backup_*.py`), documentation V1.

## Schéma de base de données (29 tables PostgreSQL)
- **Catalogue (10)** : `catalog_state` (singleton révision/epoch incrémenté par triggers), `competition`, `commune` (centres de communes AURA uniquement), `race` (dates, discipline, statut, `source_presence`), `race_type`, `source_record` (unicité provider/saison/numéro), `entry_scope` (liste d'engagement), `category`, `eligibility_rule`, `rule_category`.
- **Import, géocodage & suivi (8)** : `import_run` (`catalog_order`), `import_window`, `import_item`, `source_alias`, `source_revision` (hash métier), `geocode_cache` (TTL positif/négatif/erreur), `race_change`, `scope_change` (séquence par scope).
- **Comptes, planning & sécurité (11)** : `account`, `password_credential` (`session_version`), `auth_session` (digest SHA-256), `auth_challenge` (`confirmation|reset`), `saved_entry` (favori lié à `entry_scope`, statuts `interested|planned|registered|completed`), `personal_notification`, `personal_calendar_event_store` (séquence ICS persistée), `email_budget`, `email_address_quota`, `auth_admission_state`, `auth_admission_bucket`.

## Routes HTTP & Flux principaux
1. **SPA & santé** : `GET /` et `GET /assets/<filename>` (bundle Vite servi en même origine), `GET /api/health/live`, `GET /api/health/ready`, `GET /api/foundation/demo`.
2. **Exploration catalogue/carte/calendrier** : `GET /api/v1/catalog/options`, `GET /api/v1/races`, `GET /api/v1/map`, `GET /api/v1/races/<race_id>`.
   - Un même sélecteur SQL (`REPEATABLE READ` + `READ ONLY`) garantit la cohérence entre liste, carte GeoJSON et calendrier via `catalog_version` et curseur.
   - Filtre catégories `AND` évalué sur une **même** `entry_scope` confirmée ; rayon calculé par Haversine sur les centres de communes (épreuves non localisées exposées à part via `unlocated_ids`).
   - En interface, bascule Carte (`Altitude` 2,5D / `Summit` 3D) ↔ Calendrier mensuel en conservant filtres et caméra.
3. **Comptes & sessions** (`/api/v1/auth/*`, `/api/v1/me`) : désactivables (`AUTH_ENABLED=false`).
   - `GET /api/v1/auth/csrf`, `POST /register`, `/login`, `/logout`, `/logout-all`, `/password/change`, `/confirmation/{resend,complete}`, `/password-reset/{request,complete}`, `GET|DELETE /api/v1/me`.
   - Cookies `HttpOnly` (`__Host-raceatlas-session`, 7 j abs / 24 h idle), CSRF lié au cookie + session, contrôle `Origin`/`Sec-Fetch-Site`, admission DB (`admit_http`), verrou `Account FOR UPDATE`, Argon2id (concurrence max 2).
   - Les liens e-mail (`#confirm-email=`, `#reset-password=`) sont extraits et purgés de l'URL avant le montage React ; l'envoi s'effectue hors transaction via un worker daemon borné.
4. **Ma saison, ICS & notifications** :
   - `GET /api/v1/me/saved-entries`, `PUT .../by-scope/<scope_id>`, `PATCH|DELETE .../<entry_id>`, `GET /api/v1/me/calendar.ics`.
   - `GET /api/v1/me/notifications` (projette à la volée les `scope_change` suivis vers `personal_notification` par lots bornés) et `POST .../read-all`.
5. **Import & synchronisation** (`raceatlas/ffc/` + `raceatlas/sync/`) :
   - Parseur HTML strict offline → projection détachée (attestation requise pour révision d'identité) → géocodage caché → écriture transactionnelle sous advisory lock PostgreSQL → journalisation `source_revision` / `race_change` / `scope_change`. Le statut `to_verify` n'est appliqué qu'après un run complet réussi.
