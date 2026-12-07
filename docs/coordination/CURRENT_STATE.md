# État opérationnel RaceAtlas (V2)

Point du 7 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`). RaceAtlas V2 est fusionné sur `main` (`3d08816`).

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | DONE | Coordinateur | Schéma 4 tables, backend modulaire épuré, carte plein écran avec bandeau flottant, base Neon initialisée, PR #26 fusionnée sur `main` (`3d08816`). |
| `V2-02` · Mise en place Render Free & rôle Neon lecture seule | IN_PROGRESS | Coordinateur | Blueprint `render.yaml` à la racine avec `autoDeployTrigger: checksPass`, rôle Neon lecture seule `raceatlas_web` sur endpoint poolé TLS, déploiement Render Free Frankfurt et vérification HTTPS live. |
| `V2-03` · Import de courses & Neon Auth | TODO | À planifier | Ajouter l'import de courses et l'authentification Neon Auth sur la base V2. |

**Localisation Git.** Branche `feature/render-blueprint` créée depuis `main` (`3d08816`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) : 4 tables V2 (`commune`: 19, `category`: 12, `race`: 28, `race_category`: 117), rôle applicatif lecture seule `raceatlas_web` dédié au Web Service Render.

**Prochaine action sûre.** Auditer le Blueprint `render.yaml` via `raceatlas-tester`, merger sur `main`, puis provisionner et vérifier le service Render `raceatlas`.
