# État opérationnel RaceAtlas (V2)

Point du 8 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`). RaceAtlas V2 + PR #30 (`fd5113a`) sont fusionnés sur `main`.

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | DONE | Coordinateur | Schéma 4 tables, backend modulaire épuré, carte plein écran avec bandeau flottant, base Neon initialisée, PR #26 fusionnée sur `main` (`3d08816`). |
| `V2-02` · Mise en place Render Free & rôle Neon lecture seule | DONE | Coordinateur | Blueprint `render.yaml` (`5ff2106`), UI panneau gauche/curseur/fonds de carte (#28 `7a22ec1`), types cyclosportive/rando/école (#29 `e542652`), service Render déployé. |
| `V2-03` · Neon Auth & fenêtre « Ma saison » | IN_PROGRESS | Coordinateur | Neon Auth Managed Better Auth activé sur Neon `production` (`neon deploy`), inscription e-mail immédiate et extraction JWT EdDSA corrigées sur `fix/neon-auth-email-signup`, E2E live `/api/v1/me/season` vérifié et utilisateur de test supprimé ; configuration des variables Render et PR à venir. |

**Localisation Git.** Branche `fix/neon-auth-email-signup` créée depuis `main` (`fd5113a`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) : catalogue V2 + migration `0003_saved_race_table` + `GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_race TO raceatlas_web` + `GRANT CONNECT ON DATABASE neondb TO PUBLIC` + Neon Auth (Managed Better Auth) activé.

**Prochaine action sûre.** Ouvrir une PR / passer la revue et CI `integrated` pour `fix/neon-auth-email-signup`, puis configurer `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` et le domaine de confiance sur Render (avec accord propriétaire).
