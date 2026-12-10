---
name: raceatlas-verify
description: >-
  Use this skill when setting up the local RaceAtlas environment, starting the local
  Flask/Vite development servers, managing local PostgreSQL Docker databases, or running
  linting, contract checks, frontend tests, Alembic migration checks, Pytest, or Playwright E2E
  verification on Windows PowerShell.
---

# RaceAtlas — Vérification et environnement local (Windows PowerShell)

Toutes les commandes ci-dessous s'exécutent depuis la racine du dépôt RaceAtlas sous **Windows PowerShell**. Rapporter uniquement les commandes réellement exécutées et leurs sorties exactes.

## 1. Préparer PostgreSQL local (Docker Compose)

```powershell
docker compose up -d --wait postgres
docker compose exec postgres createdb -U raceatlas raceatlas_test
```

Les bases locales attendues sont `raceatlas_dev` (créée par Compose) et `raceatlas_test` (jetable pour les tests).

## 2. Installer les dépendances

Prérequis : Python 3.12, Node.js 24, pnpm 10.20.0, PostgreSQL 17.11.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
pnpm --dir frontend install --frozen-lockfile
```

> Sous Windows dans le sandbox Antigravity, les commandes `pnpm` qui installent ou modifient des paquets (`pnpm install`, `pnpm add`, etc.) doivent être lancées avec `BypassSandbox: true`.

## 3. Lancer le serveur local

### Build compilé sur un seul port (Flask + Waitress)

```powershell
$env:RACEATLAS_ENV = 'local'
$env:DATABASE_URL = 'postgresql+psycopg://raceatlas:raceatlas@127.0.0.1:5432/raceatlas_dev'
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m flask --app raceatlas:create_app seed-demo
pnpm --dir frontend build
.\.venv\Scripts\python.exe -m waitress --listen=127.0.0.1:5000 --call raceatlas:create_app
```

- Application locale : `http://127.0.0.1:5000` (choisir l'année 2026 pour consulter la plupart des départs de démo ; `flask --app raceatlas:create_app reset-db --yes` réinitialise et repeuple la base locale).
- Rechargement à chaud frontend (2e terminal, backend actif sur `:5000`) : `pnpm --dir frontend dev` -> `http://127.0.0.1:5173` (proxy `/api` vers `:5000`).
- Point d'entrée hébergement public (nécessite `RACEATLAS_ENV=production`, `PORT`, `DATABASE_URL` avec `sslmode=verify-full&sslrootcert=...`, **ne pas déployer sans accord propriétaire**) : `python -m raceatlas.serve`.

## 4. Suite de vérification complète

> Les tests PostgreSQL réinitialisent la base locale jetable suffixée `_test` ou `_review` uniquement si `RACEATLAS_DISPOSABLE_DB=1` est défini. Ne jamais pointer vers une base non jetable.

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
.\.venv\Scripts\python.exe -m pytest -q
```

## 5. Vérifications ciblées utiles

- Parcours navigateur E2E uniquement :
  ```powershell
  .\.venv\Scripts\python.exe -m pytest -m e2e
  ```
- Contrôle hébergement / TLS uniquement :
  ```powershell
  .\.venv\Scripts\python.exe -m pytest tests/backend/test_hosting.py -q --tb=short
  ```
- Vérification de cohérence des migrations Alembic :
  ```powershell
  .\.venv\Scripts\python.exe -m alembic check
  ```
- Sélection CI Draft / Integrated :
  ```powershell
  .\.venv\Scripts\python.exe -m pytest tests/backend/test_ci_selection.py -q
  ```
