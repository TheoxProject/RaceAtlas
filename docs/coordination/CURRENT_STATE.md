# État opérationnel RaceAtlas (V2)

Point du 10 décembre 2026. La V1.0 est figée sur le tag `v1.0.0` (`3967729a21ee8ab8086180e27f1fa24841c54020`). RaceAtlas V2 ainsi que les PR #30 (`fd5113a`), #31 (`461e5ce`), #32 (`bd89f31`), #33 (`7315a6a`), #34 (`7d04ecf`), #35 (`536c265`), #36 (`2d94d56`) et #37 (`5ce3de8`) sont fusionnés sur `main`.

| Tâche | État | Agent | Résultat attendu |
|---|---|---|---|
| `V2-01` · Refonte propre « 1 course = 1 départ » & UI plein écran | DONE | Coordinateur | Schéma 4 tables, backend modulaire épuré, carte plein écran avec bandeau flottant, base Neon initialisée, PR #26 fusionnée sur `main` (`3d08816`). |
| `V2-02` · Mise en place Render Free & rôle Neon lecture seule | DONE | Coordinateur | Blueprint `render.yaml` (`5ff2106`), UI panneau gauche/curseur/fonds de carte (#28 `7a22ec1`), types cyclosportive/rando/école (#29 `e542652`), service Render déployé. |
| `V2-03` · Neon Auth & fenêtre « Ma saison » | DONE | Coordinateur | Neon Auth Managed Better Auth activé sur Neon `production` (`require_email_verification: true`, OTP), domaines `https://raceatlas.onrender.com` et `https://raceatlas.ucthonon.fr` approuvés, Render configuré (`raceatlas_web` + `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL`), normalisation d'erreurs `@neon/auth` durcie (#32, #33). |
| `V2-04` · Correctifs suivi de course, panneau « Mon compte » & « Ma saison » | DONE | Coordinateur | Fix proxy HTTPS Waitress (`X-Forwarded-Proto`), toasts accessibles, consommation réactive de sauvegarde différée, reset `AuthModal`, panneau `Mon compte` (nom, e-mail OTP, mot de passe, suppression + purge `DELETE /api/v1/me/season`), recherche/alertes/période dans `Ma saison` (#34 `7d04ecf`, live sur `dep-dccj0h4ipgvc739pokvg`). |
| `V2-05` · Domaine personnalisé `raceatlas.ucthonon.fr` & traduction `INVALID_ORIGIN` | DONE | Coordinateur | `https://raceatlas.ucthonon.fr` ajouté aux `trusted_origins` Neon Auth `production` ; traduction française d’`INVALID_ORIGIN` dans `authClient.js` et test unitaire associé (#35 `536c265`). |
| `V2-06` · Nettoyage du dépôt, `README.md` EN avec captures live & `LICENSE` MIT | DONE | Coordinateur | Suppression des 31 docs V1 obsolètes (archivées sur `v1.0.0`), ajout de `LICENSE` (MIT) et de 3 captures live `1440×900` (`docs/assets/`), refonte du `README.md`, actualisation de la gouvernance V2, PR #36 fusionnée sur `main` (`2d94d56`). |
| `V2-07` · Légende filtrée, icônes par type & familles de couleurs par discipline | DONE | Coordinateur | Icônes par type sur marqueurs/légende/tiroir/Ma saison, palettes par discipline, badge de comptage si > 1, légende filtrée selon les sélections, PR #37 fusionnée sur `main` (`5ce3de8`). |
| `V2-08` · Icône vélo de route, `layers` pour mix intra-discipline & superposition légende | IN_PROGRESS | Coordinateur | Icône `road-bike` dédiée pour `road_race`, icône `layers` avec couleur de discipline sans double anneau pour les communes multi-types d’un même sport, et sortie de `MapControls` hors de `.map-layer` pour afficher la légende au-dessus du panneau filtre ; validation `raceatlas-tester` + CI `integrated`, puis merge sur `main`. |

**Localisation Git.** Branche `feature/mixed-icon-legend-layer` créée depuis `main` (`5ce3de8`) dans `C:/Users/theop/Documents/Sport/UCT/Organisation/RaceAtlas`.

**Base Neon.** Projet `raceatlas` (`frosty-cake-58188002`, branche `production`) : catalogue V2 + migration `0003_saved_race_table` + `GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_race TO raceatlas_web` + `GRANT CONNECT ON DATABASE neondb TO PUBLIC` + Neon Auth (Managed Better Auth, OTP requis, `https://raceatlas.onrender.com` et `https://raceatlas.ucthonon.fr` en domaines de confiance).

**Prochaine action sûre.** Committer et pousser `feature/mixed-icon-legend-layer`, ouvrir la Draft PR, faire valider le SHA figé par `raceatlas-tester` (`APPROVE`), obtenir `integrated` vert (`ci:full`) puis fusionner sur `main` et nettoyer la branche.
