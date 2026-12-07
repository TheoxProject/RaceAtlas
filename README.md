# RaceAtlas (V2)

RaceAtlas aide à découvrir les départs de courses cyclistes dans les douze départements d'Auvergne-Rhône-Alpes (`01, 03, 07, 15, 26, 38, 42, 43, 63, 69, 73, 74`). La V1.0 reste archivée sur le [tag v1.0.0](https://github.com/TheoxProject/RaceAtlas/tree/v1.0.0).

## Architecture V2

- **1 course = 1 départ** (4 tables PostgreSQL / Neon : `commune`, `category`, `race`, `race_category`) : chaque départ possède sa date, son heure de départ, sa discipline, son type d'épreuve, son club organisateur, sa commune et ses catégories acceptées. Plusieurs départs peuvent partager le même jour et une même manifestation (`event_name`).
- **Navigation fluide plein écran** : carte MapLibre GL JS (Altitude 2,5D / Summit 3D) en plein écran, bandeau flottant translucide par-dessus la carte (recherche, filtres Période / Disciplines / Catégories / Zone en popovers, bascule Carte ↔ Calendrier), et tiroir latéral coulissant à droite à la demande.

## Développement local sous Windows (PowerShell)

Prérequis : Python 3.12, Node.js 24+, pnpm 10.20.0, et une base PostgreSQL 17/18 (Docker local ou branche Neon).

```powershell
# Créer le venv Python et installer les dépendances
uv venv --seed --python 3.12 .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
pnpm --dir frontend install --frozen-lockfile

# Configurer la base cible (exemple PostgreSQL local)
$env:RACEATLAS_ENV = 'local'
$env:DATABASE_URL = 'postgresql+psycopg://raceatlas:raceatlas@127.0.0.1:5432/raceatlas_dev'

# Appliquer la migration V2 et peupler le jeu de démonstration AURA
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m flask --app raceatlas:create_app seed-demo

# Compiler le frontend et lancer le serveur
pnpm --dir frontend build
.\.venv\Scripts\python.exe -m waitress --listen=127.0.0.1:5000 --call raceatlas:create_app
```

Ouvrir `http://127.0.0.1:5000` (ou lancer `pnpm --dir frontend dev` en parallèle sur `http://127.0.0.1:5173` pour le rechargement à chaud).

Pour réinitialiser complètement une base existante (schéma + données de démo) :

```powershell
.\.venv\Scripts\python.exe -m flask --app raceatlas:create_app reset-db --yes
```

## Vérification complète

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

## Documentation

- [Architecture V2](ARCHITECTURE.md)
- [Contrat OpenAPI V2](contracts/openapi.json)
- [Workflow de l'équipe](docs/AGENT_WORKFLOW.md) · [État opérationnel](docs/coordination/CURRENT_STATE.md)
