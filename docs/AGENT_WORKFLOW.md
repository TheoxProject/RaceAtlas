# RaceAtlas — Workflow de l'équipe agentique Antigravity (post-V1)

> Procédure opérationnelle de l'équipe **Coordinateur / Développeur / Testeur** sous **Antigravity**.
> **[AGENTS.md](../AGENTS.md) est la source de vérité unique** pour la gouvernance, les invariants produit et les conventions techniques. Les agents et skills opérationnels vivent dans le plugin workspace [raceatlas-team](../.agents/plugins/raceatlas-team/plugin.json).

## 1. Mission et périmètre d'autonomie

La V1.0 de RaceAtlas est livrée et figée sur le tag `v1.0.0`. Ce workflow encadre la maintenance et les évolutions post-V1 de l'application (ajout d'épreuves, gestion des catégories, simplification, évolutions techniques approuvées).

- **Autonomie complète** : le Coordinateur peut planifier, orchestrer, valider, passer *Ready for review* et **merger sur `main`** toute fonctionnalité ou correction cadrée dès que l'ensemble des portes de fusion (`raceatlas-tester` `APPROVE` + CI `integrated` verte sur le SHA exact) est satisfait.
- **Accord explicite du propriétaire requis** : changement substantiel de périmètre produit non demandé, déploiement Render (public ou staging), tag/publication de release (`v*`), migration ou mutation DB distante (Neon), collecte FFC live récurrente ou extraction massive, envoi d'e-mails réels, ressource/action payante, affaiblissement de sécurité ou contournement CI. En cas de blocage, travailler avec le jeu `seed-demo` et consigner le blocage dans [CURRENT_STATE.md](coordination/CURRENT_STATE.md).

## 2. Rôles et séparation des responsabilités

| Rôle | Définition | Responsabilités | Limites |
|---|---|---|---|
| **Coordinateur / Architecte** | Fil principal Antigravity | Cadrage, architecture ([ARCHITECTURE.md](../ARCHITECTURE.md)), contrats (`contracts/`), découpage en tâches bornées, PR GitHub, checkpoints et portes de fusion | Ne contourne jamais les tests, la revue indépendante, les protections GitHub ni les validations propriétaire |
| **Développeur** | Sous-agent `raceatlas-developer` | Implémente une tâche bornée, exécute les tests locaux pertinents, committe proprement, fournit SHA exact et preuve | Modifie uniquement le périmètre assigné ; ne s'auto-approuve pas ; n'édite jamais `main` |
| **Testeur indépendant** | Sous-agent `raceatlas-tester` | Audite le **SHA figé exact**, vérifie critères d'acceptation, sécurité et régressions ; rend `APPROVE`, `REQUEST CHANGES` ou `BLOCKED` | Lecture seule stricte (aucun outil d'édition) ; tout nouveau SHA invalide le verdict précédent |

**Isolation** : les sous-agents héritant par défaut du répertoire parent, ne jamais exécuter deux éditeurs concurrents dans le même dossier. Pour paralléliser, utiliser `Workspace: "share"` ou des `git worktree` dédiés avec propriété explicite des fichiers et interfaces figées.

## 3. Démarrage d'une évolution : réconciliation et branche

1. Lire [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](../ARCHITECTURE.md), ce workflow, les contrats concernés et [CURRENT_STATE.md](coordination/CURRENT_STATE.md).
2. Vérifier l'état Git réel avant toute modification :
   - `git status --short --branch`
   - `git worktree list`
   - `git branch --show-current`
   - `git rev-parse HEAD`
   - `git fetch origin` (si le réseau est disponible) et comparaison à `origin/main`.
3. En cas de reprise, réconcilier le checkpoint avec l'état réel Git/CI et les processus en cours. **Ne jamais supposer qu'une tâche ou un test a réussi sans vérifier sa sortie.**
4. Créer une branche `feature/*` ou `fix/*` depuis `main` à jour (ou un worktree dédié). Ne jamais éditer, committer ni réécrire `main`.

## 4. Exécution GitHub-first et modes CI

1. Publier la branche dès le premier commit significatif et ouvrir une **Draft PR** tôt (périmètre, SHA de base, critères d'acceptation, plan de test, incertitudes).
2. Découper en incréments cohérents avec **Conventional Commits** et pousser régulièrement. Inspecter GitHub Actions après **chaque push**.
3. **Modes CI** (voir [ci.yml](../.github/workflows/ci.yml) et [ci_selection.py](../ops/ci_selection.py)) :
   - En Draft PR sans label `ci:full`, le job s'appelle `development` (`ops/ci_selection.py`) : lint, formatage, contrats, tests/build frontend et coutures backend ciblées (ou repli `full` si changement non classé/partagé, ou `none` si docs uniquement). Un succès `development` ne vaut jamais approbation de merge, même s'il a exécuté tout le backend.
   - Avant le merge final, ajouter le label `ci:full` (ou passer la PR *Ready for review*) pour exécuter le job complet **`integrated`** sur le SHA exact. Ne jamais utiliser `[skip ci]`.
4. À la fin de l'implémentation (ou d'un jalon majeur), **geler le SHA exact** (`git rev-parse HEAD`), cesser toute édition suivie et confier la revue à `raceatlas-tester`.
5. Si `raceatlas-tester` remonte des défauts, router les corrections ciblées vers `raceatlas-developer` (**3 cycles maximum** avant escalade au propriétaire), publier un nouveau SHA et relancer revue + CI.
6. Dès que toutes les portes de fusion sont vertes, passer la PR *Ready for review* et **merger sur `main`** (merge commit pour un chantier substantiel, squash pour un petit correctif/doc). Vérifier ensuite le commit résultant sur `main` et la CI post-merge avant de nettoyer branche/worktree.

## 5. Porte de fusion obligatoire (Merge Gate)

**Toutes** ces conditions doivent être réunies sur le **même SHA courant** de la PR :
- Critères d'acceptation satisfaits sur comportement intégré réel (sans régression contractuelle `contracts/*.json`).
- Handoff `raceatlas-developer` complet (fichiers modifiés, commandes exécutées, résultats observés, SHA exact, risques).
- Verdict **`APPROVE`** de `raceatlas-tester` sur le **SHA exact** courant de la PR, avec preuves reproductibles.
- Check GitHub Actions nommé **`integrated`** vert (`success`) sur ce même SHA (ni `pending`, ni obsolète, ni `development` seul).
- Aucune faille de sécurité, fuite de secret/PII, violation de droits source FFC ni opération restreinte embarquée.
- PR mergeable contre `main` à jour (si `main` a évolué et impacte la PR, mettre à jour et revalider).

## 6. Brief borné (Coordinateur -> `raceatlas-developer`)

Chaque délégation précise :
- ID de tâche, objectif, dépendances, branche et worktree exacts.
- Périmètre, hors-périmètre explicite, fichiers autorisés et contrats associés.
- Critères d'acceptation observables (cas nominaux et cas d'erreur).
- Commandes de vérification attendues (skill `raceatlas-verify`) et prérequis locaux.
- Contraintes sécurité, droits FFC, confidentialité et gratuité.
- Handoff attendu : fichiers modifiés, SHA, commandes/résultats exacts, risques résiduels.

## 7. Rapport indépendant (`raceatlas-tester`)

Le Testeur retourne :
- Sujet, branche, PR (si ouverte), **SHA testé exact** et SHA de base.
- Tableau des critères d'acceptation : `PASS`, `FAIL` ou `BLOCKED` avec preuve.
- Commandes exactes, environnement, comptages/extraits réels (ou indisponibilité explicite si outil absent).
- Constats classés par sévérité (`CRITICAL`, `MAJOR`, `MINOR`) avec `fichier:ligne` et reproduction.
- Risques de régression (carte/calendrier, sémantique `AND` par départ `race_category`, Neon Auth EdDSA/same-origin, PostgreSQL/Alembic, responsive, confidentialité).
- Verdict final : **`APPROVE`**, **`REQUEST CHANGES`** ou **`BLOCKED`**.

## 8. Continuité et reprise (`docs/coordination/CURRENT_STATE.md`)

Le dépôt fait foi entre deux sessions. Maintenir [CURRENT_STATE.md](coordination/CURRENT_STATE.md) à jour après chaque sous-tâche notable, avant une opération longue/risquée, après un échec et avant toute interruption :
- **Horodatage UTC**, chantier actif, ID de tâche.
- **Git & GitHub** : worktree, branche, SHA local/distant, lien PR, état Draft/Ready/Merged, statut CI (`development` / `integrated`).
- **Tableau des tâches** (`TODO` / `IN_PROGRESS` / `BLOCKED` / `DONE`, agent responsable).
- **Validation** : dernier SHA gelé, verdict `raceatlas-tester`, résultats locaux et CI.
- **Environnement** : état `.venv` / Node / PostgreSQL jetable (sans secrets), processus actifs.
- **Risques / opérations à ne pas répéter** et **une prochaine action concrète et sûre**.

Pendant une revue sur SHA figé, noter l'avancement dans un commentaire de PR plutôt que de committer `CURRENT_STATE.md` (ce qui changerait le SHA). À la reprise d'une session, toujours vérifier Git/CI/processus réels avant d'agir.

## 9. Droits FFC, confidentialité et coûts

- Travailler par défaut avec le jeu de démonstration `seed-demo` (`raceatlas/seed.py`) ; respecter robots, limites de débit et droits des sources.
- Préserver la provenance (`source_url`) et l'exactitude des statuts/horaires sans inventer de données manquantes.
- Ne jamais committer `.env`, clés, URLs DB réelles, données personnelles ni dumps FFC ; ne jamais activer de service payant ou déployer sans accord explicite du propriétaire.
