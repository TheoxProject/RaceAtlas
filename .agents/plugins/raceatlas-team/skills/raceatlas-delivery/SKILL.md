---
name: raceatlas-delivery
description: >-
  Use this skill when coordinating a RaceAtlas feature or fix through the Antigravity
  GitHub-first workflow: branching/worktrees, bounded briefs for raceatlas-developer, frozen-SHA
  review by raceatlas-tester, Draft PR to ci:full/integrated merge gates, updating
  docs/coordination/CURRENT_STATE.md, merging to main, or resuming an interrupted session.
---

# RaceAtlas — Livraison GitHub-first et orchestration Antigravity

Ce runbook décrit la conduite opérationnelle du trio **Coordinateur (fil principal)** / **`raceatlas-developer`** / **`raceatlas-tester`**, conformément à `AGENTS.md` et `docs/AGENT_WORKFLOW.md`.

## 1. Démarrer ou reprendre une tâche

1. Lire `AGENTS.md`, `ARCHITECTURE.md`, `docs/AGENT_WORKFLOW.md` et `docs/coordination/CURRENT_STATE.md`.
2. Inspecter l'état Git réel avant toute action :
   ```powershell
   git status --short --branch
   git worktree list
   git branch --show-current
   git rev-parse HEAD
   ```
3. Vérifier si un sous-agent, une migration, un serveur ou une suite de tests tourne encore. Faire foi aux résultats Git/CI/tests exécutés plutôt qu'aux notes narratives.
4. Partir du dernier `origin/main` vérifié sur une branche `feature/<sujet>` ou `fix/<sujet>` (dans un worktree dédié si d'autres chantiers tournent en parallèle). **Ne jamais éditer ni committer sur `main`.**

## 2. Brief borné vers `raceatlas-developer`

Lors de l'appel à `invoke_subagent` (ou `/teamwork`) avec `raceatlas-developer`, inclure systématiquement :
- **ID de tâche**, objectif, dépendances et **branche / worktree** exacts.
- **Périmètre explicite**, non-objectifs, fichiers autorisés et contrats (`contracts/*.json`) concernés.
- **Critères d'acceptation observables** (cas nominaux et cas négatifs).
- **Vérifications locales attendues** (voir skill `raceatlas-verify`) et prérequis d'environnement.
- **Garde-fous** : fixtures synthétiques uniquement, pas de secrets/PII, pas d'action restreinte.

Règle d'isolation : ne jamais lancer deux `raceatlas-developer` concurrents dans le même répertoire. Utiliser `Workspace: "share"` ou un `git worktree` séparé avec propriété de fichiers disjointe.

## 3. Cycle PR et validation sur SHA figé

1. Publier la branche dès le premier commit significatif et ouvrir une **Draft PR** tôt avec le périmètre, les critères d'acceptation et le plan de test.
2. Vérifier GitHub Actions après **chaque push** (en Draft sans label `ci:full`, le job s'appelle `development` via `ops/ci_selection.py`).
3. À la fin de l'implémentation, **geler le SHA exact** (`git rev-parse HEAD`) :
   - Interrompre toute modification suivie.
   - Lancer `raceatlas-tester` sur ce SHA exact et sa base de comparaison.
   - Si des corrections sont nécessaires, boucler avec `raceatlas-developer` (**max 3 cycles** avant escalade au propriétaire), publier un nouveau SHA et relancer la revue.
   - Si le SHA change pour quelque raison que ce soit (même pour un doc/checkpoint), le verdict précédent devient caduc.
4. Ajouter le label `ci:full` sur la PR (ou passer *Ready for review*) pour exécuter le job complet **`integrated`** sur le SHA final gelé.

## 4. Merge gate et finalisation

Ne passer à la fusion sur `main` que lorsque **toutes** les conditions sont vérifiées :
- Critères d'acceptation validés sur comportement intégré réel.
- `raceatlas-tester` a retourné **`APPROVE`** sur le **SHA exact courant** de la PR.
- Le check GitHub Actions nommé **`integrated`** est **vert sur ce même SHA** (un job `development` vert ne suffit jamais, même s'il a basculé en backend `full`).
- La PR est mergeable contre `main` à jour et n'embarque aucune opération restreinte (déploiement Render, mutation Neon, collecte FFC live, e-mail Resend réel, action payante, tag `v*`).

Après merge confirmé sur GitHub :
- Vérifier le commit de merge sur `main` et le passage au vert de la CI post-merge.
- Mettre à jour `docs/coordination/CURRENT_STATE.md` (sur une branche de suite ou au prochain lot) et nettoyer la branche / le worktree fusionnés uniquement après avoir vérifié l'absence de travail non commité.

## 5. Checkpoint continu (`docs/coordination/CURRENT_STATE.md`)

Mettre à jour le checkpoint après chaque jalon notable, après un échec important et avant toute interruption :
- Lot/sujet actif, IDs de tâches (`TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`).
- Worktree, branche, SHA local, PR et statut CI (`development` / `integrated`).
- Dernier SHA gelé revu par `raceatlas-tester` et verdict.
- État de l'environnement local et actions à **ne pas répéter aveuglément**.
- **Une prochaine action sûre et concrète**.

Pendant une revue de SHA figé en cours, consigner les notes de suivi dans un commentaire de PR plutôt que de committer `CURRENT_STATE.md` (ce qui invaliderait le SHA).
