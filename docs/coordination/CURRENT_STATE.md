# État opérationnel RaceAtlas (post-V1)

Point du 1er décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`, `main` à `53b702b40a6a1922f0c3cda72fbb2ed39cbe778c`). Les preuves de recette V1 figurent dans le dossier de validation : [Validation V1](../readiness/validation-v1.md).

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `AGY-01` · Migration workflow Antigravity | DONE | Coordinateur | `AGENTS.md` unique consolidé, `ARCHITECTURE.md` versionné, plugin `.agents/plugins/raceatlas-team/` créé, ancienne config Codex retirée, workflow et checkpoint mis à jour (fusionné sur `main` à `53b702b`). |
| `CI-OPT-01` · Parallélisation CI GitHub Actions | IN_REVIEW | Développeur | Pipeline découpé en 7 jobs (`plan`, `static-frontend`, `backend-1`, `backend-2`, `e2e-accounts`, `e2e-discovery`, `integrated`), Postgres `postgres:17.11-alpine` sur `tmpfs`, cache Playwright Chromium et tests `ops/ci_selection.py` sur `feature/ci-parallelization`. |
| `POST-V1` · Évolutions fonctionnelles | TODO | À attribuer | Cadrer les pistes post-V1 : ajout d'épreuves, refonte de la gestion des catégories, simplification et évaluation d'une transition vers Neon Auth. |

**Localisation Git.** Branche `feature/ci-parallelization` créée depuis `main` (`53b702b40a6a1922f0c3cda72fbb2ed39cbe778c`) dans le dépôt principal (`C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`). Aucun push ni PR ouverte pour cette branche par `raceatlas-developer`. Note : d'anciens worktrees V1 existent encore hors du dépôt.

**Validation & CI.** Vérifications statiques PowerShell effectuées sur `ops/ci_selection.py`, `tests/backend/test_ci_selection.py` (longueurs de ligne `<= 100`, structure/indentation YAML de `.github/workflows/ci.yml`, `git status` et `git diff`). Python, `ruff`, `pytest`, `node` et `pnpm` n'étant pas provisionnés dans ce poste local, l'exécution de `pytest` / `ruff` / CI complète sera vérifiée via `raceatlas-tester` et GitHub Actions.

**Environnement local.** Dans ce poste de travail, `.venv`, `node` et `pnpm` ne sont pas encore provisionnés dans le checkout courant ; PostgreSQL Docker et les dépendances dev restent à installer via le skill `raceatlas-verify` avant de lancer les tests applicatifs en local.

**Risques et restrictions.** Conserver les garde-fous de [AGENTS.md](../../AGENTS.md) et [AGENT_WORKFLOW.md](../AGENT_WORKFLOW.md) : aucun déploiement Render, aucune migration Neon distante, aucune collecte FFC live récurrente ni envoi e-mail Resend réel sans accord explicite du propriétaire.

**À ne pas répéter aveuglément.** Ne pas rejouer le chargement ponctuel des courses ni la géolocalisation validée pour la V1, et ne pas éditer directement `main`.

**Prochaine action sûre.** Revue indépendante `raceatlas-tester` sur le SHA figé de `feature/ci-parallelization`, puis push, ouverture de la Draft PR, activation de `ci:full` pour valider le job `integrated` complet (7 jobs) avant merge autonome sur `main`.
