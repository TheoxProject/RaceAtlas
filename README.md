# RaceAtlas

[![Live App](https://img.shields.io/badge/Live%20App-raceatlas.ucthonon.fr-F97316?style=for-the-badge)](https://raceatlas.ucthonon.fr)
[![CI](https://github.com/TheoxProject/RaceAtlas/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/TheoxProject/RaceAtlas/actions/workflows/ci.yml)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](pyproject.toml)
[![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](frontend/package.json)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](compose.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-111F37.svg)](LICENSE)

**RaceAtlas** is a full-screen interactive map and monthly calendar for discovering and planning cycling race starts across the **12 departments of Auvergne-Rhône-Alpes** (`01, 03, 07, 15, 26, 38, 42, 43, 63, 69, 73, 74`).

> **Note:** The web application interface is in **French** for local riders and clubs. RaceAtlas V1.0 remains archived on the [`v1.0.0`](https://github.com/TheoxProject/RaceAtlas/tree/v1.0.0) tag.

![RaceAtlas 3D Satellite Map over Auvergne-Rhône-Alpes](docs/assets/map-hero.png)

---

## Key Features

- **2.5D & 3D Terrain Map (`MapLibre GL JS`)** — Full-screen interactive map with **Altitude (2.5D)** and **Summit (3D)** relief powered by Mapterhorn Terrarium DEM tiles, plus 4 keyless basemaps (**OpenFreeMap Liberty**, **OpenFreeMap Positron**, **IGN Plan**, and **IGN Satellite**). Markers are placed strictly on commune centers (`commune`).
- **"1 Race = 1 Start" Data Model** — Every race start carries its own date, optional start time, discipline (`road`, `track`, `cyclocross`, `gravel`, `mtb`), race type (`road_race`, `time_trial`, `hill_climb`, `cyclosportive`, `randonnee`, `cycling_school`, `track`, `gravel_race`, `xco`, `enduro`, `downhill`, `cyclocross`), organizing club, commune, and accepted categories (`race_category`). Multiple starts on the same event share an optional `event_name`.
- **Precision Filtering** — Retractable filter sidebar and top period slider (`Année`, `Mois`, `Sem.`) featuring:
  - Per-start `OR` / `AND` category matching
  - Accent-insensitive pure-SQL search (`catalog_normalize` — zero third-party PostgreSQL extensions required)
  - Department multi-select and Haversine radius filtering around any commune
- **Monthly Calendar & `.ics` Export** — Toggle seamlessly between the map and the monthly calendar sharing the exact same filter state, and export saved races from **Ma saison** to standard `.ics` calendars.
- **Account & Season Planning (`Neon Auth` + `Ma saison`)** — Optional Managed Better Auth (`EdDSA` JWT/JWKS verification with email OTP) lets riders save starts into **Ma saison** (`interested`, `planned`, `registered`, `completed`) with personal notes, filtering, and account management.

---

## Interface Preview

| Multi-Start Commune Drawer | Monthly Calendar View |
| :---: | :---: |
| ![Commune Race Starts Drawer](docs/assets/race-drawer.png) | ![Monthly Calendar View](docs/assets/calendar-view.png) |
| *Expanding a commune marker lists every start with discipline color, category chips, and quick season saving.* | *Monthly calendar sharing all sidebar filters and period controls across Auvergne-Rhône-Alpes.* |

---

## Architecture & Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 7, MapLibre GL JS 5, `@neon/auth`, modular CSS, Vitest + Testing Library, ESLint (`--max-warnings 0`) |
| **Backend** | Python 3.12, Flask 3, SQLAlchemy 2, Alembic, `psycopg[binary]`, Waitress, `PyJWT[crypto]`, `jsonschema`, Ruff |
| **Database & Auth** | PostgreSQL 17 / Neon (5 tables: `commune`, `category`, `race`, `race_category`, `saved_race`), Neon Auth (EdDSA/JWKS) |
| **Hosting & CI** | Render Blueprint ([`render.yaml`](render.yaml)), GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)) with `development` & `integrated` gates |

```mermaid
flowchart LR
  User["Browser (React 19 + MapLibre GL JS)"] -->|"HTTPS / JSON + Bearer EdDSA JWT"| Flask["Flask 3 + Waitress (raceatlas/)"]
  User -->|"Sign-in / OTP / Profile"| NeonAuth["Neon Auth (Managed Better Auth)"]
  Flask -->|"JWKS public key verification"| NeonAuth
  Flask -->|"SQLAlchemy 2 (REPEATABLE READ / write_session)"| PG[("PostgreSQL 17 / Neon")]
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full technical blueprint and [contracts/openapi.json](contracts/openapi.json) for the API specification.

---

## Project Structure

```text
RaceAtlas/
├── raceatlas/              # Flask app factory, auth, config, ORM models, seed & CLI
│   ├── catalog/            # Filtering, validation, SQL queries & serializers
│   └── season/             # "Ma saison" CRUD queries (saved_race)
├── frontend/               # React 19 + Vite 7 + MapLibre GL JS SPA (pnpm)
├── migrations/             # Reversible Alembic migrations (0001..0003)
├── contracts/              # OpenAPI 3 & JSON Schema contracts
├── tests/                  # Pytest + Playwright E2E, Node contract tests
├── ops/                    # Render build script & CI shard selector
├── docs/                   # Screenshots (assets/), agent workflow & state checkpoint
├── compose.yaml            # Local PostgreSQL 17 Docker service
└── render.yaml             # Render Free Blueprint
```

---

## Local Development

### Prerequisites

- **Python 3.12**
- **Node.js 24+** and **pnpm 10.20.0**
- **Docker** (for local PostgreSQL 17 via [`compose.yaml`](compose.yaml)) or a Neon branch

### Setup & Run (Windows PowerShell)

```powershell
# 1. Start local PostgreSQL 17 and create the disposable test database
docker compose up -d --wait postgres
docker compose exec postgres createdb -U raceatlas raceatlas_test

# 2. Install Python and frontend dependencies
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
pnpm --dir frontend install --frozen-lockfile

# 3. Configure local environment
$env:RACEATLAS_ENV = 'local'
$env:DATABASE_URL = 'postgresql+psycopg://raceatlas:raceatlas@127.0.0.1:5432/raceatlas_dev'

# 4. Run Alembic migrations and seed AURA demo race starts
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m flask --app raceatlas:create_app seed-demo

# 5. Build the SPA and start Waitress
pnpm --dir frontend build
.\.venv\Scripts\python.exe -m waitress --listen=127.0.0.1:5000 --call raceatlas:create_app
```

Open **`http://127.0.0.1:5000`**. For frontend hot-module reload during active UI work, run `pnpm --dir frontend dev` in a second terminal and open `http://127.0.0.1:5173` (which proxies `/api` to `:5000`).

> **macOS / Linux:** Replace `.\.venv\Scripts\python.exe` with `.venv/bin/python` and `$env:VAR = '...'` with `export VAR='...'`.

To wipe and re-seed a local database cleanly:

```powershell
.\.venv\Scripts\python.exe -m flask --app raceatlas:create_app reset-db --yes
```

---

## API Overview

| Method & Path | Auth | Description |
|---|---|---|
| `GET /api/health/live` | Public | Liveness probe |
| `GET /api/health/ready` | Public | Database readiness probe |
| `GET /api/v1/catalog/options` | Public | Disciplines, race types, categories, and AURA departments |
| `GET /api/v1/races` | Public | Filtered race starts (period, discipline/type, `OR`/`AND` categories, search, zone/radius) |
| `GET /api/v1/races/<race_id>` | Public | Single race start details |
| `GET /api/v1/auth/config` | Public | Non-secret Neon Auth configuration (`enabled`, `base_url`, providers) |
| `GET /api/v1/me/season` | Bearer JWT | List saved races and status counts for the signed-in rider |
| `PUT /api/v1/me/season/<race_id>` | Bearer JWT + Same-Origin | Save or update a race start status (`interested`, `planned`, `registered`, `completed`) and note |
| `DELETE /api/v1/me/season/<race_id>` | Bearer JWT + Same-Origin | Remove a race start from "Ma saison" |
| `DELETE /api/v1/me/season` | Bearer JWT + Same-Origin | Purge all saved races for the signed-in rider |

---

## Verification & Quality Gates

```powershell
$env:TEST_DATABASE_URL = 'postgresql+psycopg://raceatlas:raceatlas@127.0.0.1:5432/raceatlas_test'
$env:RACEATLAS_DISPOSABLE_DB = '1'

.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m ruff check raceatlas migrations tests/backend ops
.\.venv\Scripts\python.exe -m ruff format --check raceatlas migrations tests/backend ops
node --test tests/contracts/contracts.test.mjs
pnpm --dir frontend lint
pnpm --dir frontend test
pnpm --dir frontend build
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m pytest -v
```

GitHub Actions (`.github/workflows/ci.yml`) runs targeted **`development`** checks on Draft PRs (`ops/ci_selection.py`) and requires the full **`integrated`** job (including PostgreSQL 17 and Playwright Chromium E2E tests) to pass before merging to `main`.

---

## Documentation & License

- [Technical Architecture (FR)](ARCHITECTURE.md)
- [OpenAPI Specification](contracts/openapi.json)
- [Project Governance & Rules (FR)](AGENTS.md) · [Agent Workflow (FR)](docs/AGENT_WORKFLOW.md) · [Current Operational State (FR)](docs/coordination/CURRENT_STATE.md)
- [RaceAtlas V1.0 Archive](https://github.com/TheoxProject/RaceAtlas/tree/v1.0.0)
- Licensed under the [MIT License](LICENSE).
