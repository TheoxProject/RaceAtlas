# État opérationnel RaceAtlas (V2)

Point du 7 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`). RaceAtlas V2 est fusionné sur `main` (`e542652`).

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | DONE | Coordinateur | Schéma 4 tables, backend modulaire épuré, carte plein écran avec bandeau flottant, base Neon initialisée, PR #26 fusionnée sur `main` (`3d08816`). |
| `V2-02` · Mise en place Render Free & rôle Neon lecture seule | DONE | Coordinateur | Blueprint `render.yaml` (`5ff2106`), UI panneau gauche/curseur/fonds de carte (#28 `7a22ec1`), types cyclosportive/rando/école (#29 `e542652`), service Render déployé. |
| `V2-03` · Neon Auth & fenêtre « Ma saison » | IN_PROGRESS | Coordinateur | Auth Neon Managed Better Auth (Email/OTP/Google), table `saved_race` + API JWT/JWKS `/api/v1/me/season`, modale « Ma saison » + export `.ics`, rollout Neon `production` et Render. |

**Localisation Git.** Branche `feature/neon-auth-my-season` créée depuis `main` (`e542652`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) : catalogue V2 + migration `0003_saved_race_table` + `GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_race TO raceatlas_web`.

**Prochaine action sûre.** Finaliser les tests, soumettre la revue `raceatlas-tester`, passer `integrated` en CI, merger sur `main`, puis activer Neon Auth sur `production` et configurer Render.
