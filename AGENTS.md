# RaceAtlas — Règles projet et gouvernance agentique

> Règles de référence pour le développement de **RaceAtlas** sous **Antigravity**.
> Ce fichier consolide la gouvernance d'équipe, les invariants produit, les garde-fous de sécurité et les conventions techniques du dépôt.

## 1. Projet et sources de vérité

RaceAtlas est une application web de découverte et de planification de courses cyclistes sur les 12 départements d'Auvergne-Rhône-Alpes (`01, 03, 07, 15, 26, 38, 42, 43, 63, 69, 73, 74`). La V1.0 est figée sur le tag `v1.0.0`.

- **Stack** : React 19 + Vite 7 + MapLibre GL JS 5, Python 3.12 + Flask 3 + SQLAlchemy 2 + Alembic, PostgreSQL 17, GitHub Actions (`development` / `integrated`), cible Render Free + Neon Free (uniquement avec accord propriétaire).
- **Documents à consulter avant décision** :
  1. Ce fichier `AGENTS.md` (politique et conventions faisant autorité).
  2. `ARCHITECTURE.md` (cartographie technique, schéma et flux HTTP).
  3. `docs/AGENT_WORKFLOW.md` (procédure détaillée Coordinateur / Développeur / Testeur).
  4. `contracts/` et `fixtures/` (contrats OpenAPI/JSON Schema et jeux synthétiques).
  5. `docs/coordination/CURRENT_STATE.md` (checkpoint opérationnel en cours).
  6. Le plugin workspace `.agents/plugins/raceatlas-team/` (agents `raceatlas-developer`, `raceatlas-tester` et skills `raceatlas-verify`, `raceatlas-delivery`).

## 2. Autonomie post-V1 et opérations restreintes

**Autonomie complète sur le cycle de développement** pour toute fonctionnalité ou correction cadrée :
- Travailler sur une branche `feature/*` ou `fix/*` (worktree dédié si parallèle), jamais directement sur `main`.
- Publier des commits **Conventional Commits**, ouvrir une **Draft PR** tôt, exécuter les tests locaux et suivre GitHub Actions à chaque push.
- Faire vérifier le SHA figé exact par `raceatlas-tester`, activer le label `ci:full` pour obtenir le job `integrated` vert sur ce même SHA, passer la PR *Ready for review* et **merger sur `main` de manière autonome uniquement lorsque toutes les portes de fusion sont vertes**, puis nettoyer la branche et le worktree fusionnés.

**Accord explicite du propriétaire obligatoire pour :**
- Tout changement substantiel de périmètre produit non demandé.
- Tout déploiement public ou staging (Render), publication ou tag de release (`v*`).
- Toute migration ou mutation de base de données distante (dont Neon).
- Toute collecte FFC live récurrente, extraction massive ou republication sans droits établis.
- Tout envoi d'e-mails réels (Resend) ou toute action/ressource payante ou changement de forfait.
- Toute modification des politiques de sécurité/permissions, affaiblissement de contrôles ou contournement CI (`[skip ci]`).

En cas de blocage sur une action restreinte, poursuivre avec les fixtures synthétiques ou le périmètre autorisé et consigner le blocage dans `docs/coordination/CURRENT_STATE.md`.

## 3. Équipe agentique Antigravity (3 rôles)

- **Coordinateur / Architecte (fil principal Antigravity)** : porte l'architecture, les contrats, le découpage en tâches bornées, l'orchestration (`invoke_subagent` / `/teamwork`), les PR, les checkpoints et les portes de fusion.
- **Développeur (`raceatlas-developer`)** : implémente uniquement la tâche, les fichiers et les critères assignés ; exécute les tests locaux pertinents ; produit des commits propres et un handoff auditable (fichiers modifiés, SHA exact, commandes/résultats, risques résiduels).
- **Testeur indépendant (`raceatlas-tester`)** : rôle strictement en **lecture seule** sur le code produit (sans `edit_file` ni `write_file`) ; vérifie un **SHA figé exact**, les critères d'acceptation, la sécurité et les régressions ; rend `APPROVE`, `REQUEST CHANGES` ou `BLOCKED`.

Règles de coordination :
- Ne jamais exécuter deux agents éditeurs concurrents dans le même répertoire de travail ; isoler tout chantier parallèle via `Workspace: "share"` ou un `git worktree` dédié avec propriété explicite des fichiers.
- Limiter les allers-retours de correction à **3 cycles ciblés** maximum avant escalade.
- Toute modification après revue (même documentaire) crée un nouveau SHA et exige une validation à jour.

## 4. Invariants produit V1 à préserver (sauf évolution explicitement décidée)

- **Périmètre géographique strict** : les 12 départements d'Auvergne-Rhône-Alpes (`01, 03, 07, 15, 26, 38, 42, 43, 63, 69, 73, 74`).
- **Carte & calendrier** : modes **Altitude** (2,5D) et **Summit** (3D) + calendrier mensuel (pas de page « vue liste » séparée) ; filtre discipline partagé (`road`, `track`, `cyclocross`, `gravel`, `mtb` ; types Route `road_race`, `time_trial`, `hill_climb`) ; filtrage temporel centré sur l'année civile `Europe/Paris` sans réinitialiser la caméra.
- **Localisation** : marqueurs uniquement sur centres de communes (`commune_center`), jamais de coordonnées de départ inventées ; géocodage caché ; épreuves non localisées conservées et signalées distinctement.
- **Catégories & provenance** : modes `OR` et `AND`, où `AND` est satisfait par une **même `entry_scope`** confirmée (jamais en combinant plusieurs listes ou courses) ; expansion de `Access`/`Open` uniquement si confirmée à la source ; libellés bruts et provenance conservés ; une absence à la source passe en `to_verify`, jamais automatiquement en `cancelled`.
- **Comptes & Ma saison** : favoris rattachés à une `entry_scope` (`interested`, `planned`, `registered`, `completed`) ; `registered` est déclaratif (non vérifié FFC) ; UI sport navy `#111F37` / orange `#F97316`.

## 5. Conventions techniques et sécurité

- **Backend (Python 3.12)** :
  - Formattage/lint Ruff (`pyproject.toml` : `line-length = 100`, `target-version = "py312"`, règles `E`, `F`, `I`).
  - Dépendances épinglées dans `requirements.txt`, `requirements-dev.txt` et `constraints.txt` (maintenir la cohérence avec `pyproject.toml`).
  - PostgreSQL 17 sans extension tierce (`unaccent` et `PostGIS` interdits) ; toute évolution de schéma passe par une révision Alembic testable en `upgrade` et `downgrade`.
- **Sécurité HTTP** :
  - Réponses JSON en `Cache-Control: no-store`, erreurs génériques avec `request_id` sans jamais exposer SQL, URL DB ou PII.
  - Mutations auth/planning/notifications soumises à `Origin`/`Sec-Fetch-Site`, CSRF lié à la session, `admit_http` et verrou `Account FOR UPDATE` ; aucune I/O réseau/e-mail sous transaction DB.
- **Frontend (React 19 + Vite 7 + pnpm 10.20.0 + Node 24)** :
  - ESLint strict (`pnpm --dir frontend lint` avec `--max-warnings 0` et `eslint-plugin-react-hooks`).
  - Tests unitaires Vitest + `@testing-library/react` sous `jsdom` dans `frontend/src/*.test.{js,jsx}`.
  - Aucun secret ni jeton de session en JS ou `localStorage` ; preuves `#confirm-email=` / `#reset-password=` retirées de l'URL avant montage React.
- **Contrats, Git & CI** :
  - Toute évolution d'API ou de filtre doit rester alignée avec `contracts/*.json` et validée par `tests/contracts/contracts.test.mjs`.
  - En CI GitHub Actions (`.github/workflows/ci.yml`), une Draft PR exécute `development` (`ops/ci_selection.py`) ; le merge exige le job `integrated` complet (`ci:full` ou PR prête) sur le SHA exact.
  - Ne jamais réécrire l'historique partagé (`force-push`, `reset`) sur une branche publiée et ne jamais utiliser `[skip ci]`.

## 6. Données, secrets et vérifications honnêtes

- Utiliser les fixtures synthétiques (`fixtures/catalog.v1.json`, `fixtures/ffc/`) par défaut. Respecter robots, limites de débit et droits des sources ; ne pas contourner les contrôles d'accès.
- Ne jamais committer `.env`, clés (`AUTH_CSRF_KEY`, `AUTH_RATE_KEY`, `RESEND_API_KEY`), URLs DB réelles, données personnelles de participants ou dumps FFC bruts ; ne jamais exposer de secrets dans les logs ou PR.
- Rapporter uniquement les commandes réellement exécutées et leurs résultats observés (sans extrapoler ni passer de tests sous silence).
- S'appuyer sur les skills du plugin `raceatlas-team` : `raceatlas-verify` (commandes exactes PowerShell) et `raceatlas-delivery` (cycle PR, merge gates et reprise sur `CURRENT_STATE.md`).
