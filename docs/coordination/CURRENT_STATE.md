# État opérationnel RaceAtlas (post-V1)

Point du 30 novembre 2026 (15:45 UTC). La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`, `main` à `917f1b3` après rafraîchissement documentaire). Les preuves de recette V1 figurent dans le dossier de validation : [Validation V1](../readiness/validation-v1.md).

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `AGY-01` · Migration workflow Antigravity | DONE | Coordinateur | `AGENTS.md` unique consolidé, `ARCHITECTURE.md` versionné, plugin `.agents/plugins/raceatlas-team/` créé, ancienne config Codex retirée, workflow et checkpoint mis à jour sur `feature/antigravity-workflow`. |
| `POST-V1` · Évolutions fonctionnelles | TODO | À attribuer | Cadrer les pistes post-V1 : ajout d'épreuves, refonte de la gestion des catégories, simplification et évaluation d'une transition vers Neon Auth. |

**Localisation Git.** Branche `feature/antigravity-workflow` créée depuis `main` (`917f1b3`) dans le dépôt principal (`C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`). Aucun push ni PR ouverte pour cette branche à ce stade. Note : d'anciens worktrees V1 existent encore hors du dépôt.

**Validation & CI.** Vérifications locales de structure (JSON `plugin.json`, taille `AGENTS.md`, frontmatter YAML, liens relatifs, absence de références obsolètes) validées avant commit ; la sélection CI `ops/ci_selection.py` et la suite applicative restent à exécuter via GitHub Actions ou après provisioning local.

**Environnement local.** Dans ce poste de travail, `.venv`, `node` et `pnpm` ne sont pas encore provisionnés dans le checkout courant ; PostgreSQL Docker et les dépendances dev restent à installer via le skill `raceatlas-verify` avant de lancer les tests applicatifs en local.

**Risques et restrictions.** Conserver les garde-fous de [AGENTS.md](../../AGENTS.md) et [AGENT_WORKFLOW.md](../AGENT_WORKFLOW.md) : aucun déploiement Render, aucune migration Neon distante, aucune collecte FFC live récurrente ni envoi e-mail Resend réel sans accord explicite du propriétaire.

**À ne pas répéter aveuglément.** Ne pas rejouer le chargement ponctuel des courses ni la géolocalisation validée pour la V1, et ne pas éditer directement `main`.

**Prochaine action sûre.** Pousser `feature/antigravity-workflow`, ouvrir la PR, activer `ci:full` pour valider le job `integrated` et lancer la revue indépendante `raceatlas-tester` sur le SHA figé avant merge autonome sur `main`.
