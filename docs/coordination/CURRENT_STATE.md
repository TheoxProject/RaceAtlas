# État opérationnel RaceAtlas (V2)

Point du 9 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`). RaceAtlas V2 ainsi que les PR #30 (`fd5113a`), #31 (`461e5ce`), #32 (`bd89f31`) et #33 (`7315a6a`) sont fusionnés sur `main`.

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | DONE | Coordinateur | Schéma 4 tables, backend modulaire épuré, carte plein écran avec bandeau flottant, base Neon initialisée, PR #26 fusionnée sur `main` (`3d08816`). |
| `V2-02` · Mise en place Render Free & rôle Neon lecture seule | DONE | Coordinateur | Blueprint `render.yaml` (`5ff2106`), UI panneau gauche/curseur/fonds de carte (#28 `7a22ec1`), types cyclosportive/rando/école (#29 `e542652`), service Render déployé. |
| `V2-03` · Neon Auth & fenêtre « Ma saison » | DONE | Coordinateur | Neon Auth Managed Better Auth activé sur Neon `production` (`require_email_verification: true`, OTP), domaine `https://raceatlas.onrender.com` approuvé, Render configuré (`raceatlas_web` + `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL`), normalisation d'erreurs `@neon/auth` durcie (#32, #33). |
| `V2-04` · Correctifs suivi de course, panneau « Mon compte » & « Ma saison » | IN_PROGRESS | Coordinateur | Fix proxy HTTPS Waitress (`X-Forwarded-Proto`), toasts accessibles, consommation réactive de sauvegarde différée, reset `AuthModal`, panneau `Mon compte` (nom, e-mail OTP, mot de passe, suppression + purge `DELETE /api/v1/me/season`), recherche/alertes/période dans `Ma saison`. |

**Localisation Git.** Branche `feature/account-management-and-season-fixes` créée depuis `main` (`7315a6a`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) : catalogue V2 + migration `0003_saved_race_table` + `GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_race TO raceatlas_web` + `GRANT CONNECT ON DATABASE neondb TO PUBLIC` + Neon Auth (Managed Better Auth, OTP requis, `https://raceatlas.onrender.com` en domaine de confiance).

**Prochaine action sûre.** Valider la suite locale + revue `raceatlas-tester` + CI `integrated`, fusionner sur `main`, puis vérifier le déploiement automatique Render (`https://raceatlas.onrender.com`).
