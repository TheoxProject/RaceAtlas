# État opérationnel RaceAtlas (V2)

Point du 7 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`).

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | IN_REVIEW | Coordinateur | Schéma 4 tables (`commune`, `category`, `race`, `race_category`), backend modulaire épuré, carte plein écran avec bandeau flottant et tiroir coulissant, entêtes anglais sur chaque fichier, base Neon réinitialisée avec jeu de démo AURA, tests et CI alignés sur `feature/v2-clean-architecture`. |
| `V2-02` · Import de courses & Neon Auth | TODO | À planifier | Ajouter l'import de courses et l'authentification Neon Auth sur cette nouvelle base V2 propre. |

**Localisation Git.** Branche `feature/v2-clean-architecture` créée depuis `main` (`85e9260`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) nettoyé et initialisé sur le schéma V2 (4 tables) avec le jeu de démonstration réaliste AURA (avec accord explicite du propriétaire).

**Environnement local.** Python 3.12.16 provisionné via `uv` dans `.venv/`, Node `v26.14.0`, `pnpm 10.20.0`, CLI Neon `9.15.0`.

**Prochaine action sûre.** Revue indépendante `raceatlas-tester` sur le SHA figé de `feature/v2-clean-architecture`, push, validation CI `integrated`, puis merge autonome sur `main`.
