"""Playwright Chromium E2E tests for V2 map, left panel, period slider, map switcher, calendar."""

import threading

import pytest
from map_support import (
    camera,
    intercept_map,
    launch,
    limit_software_map_framebuffer,
    set_civil_date,
)
from playwright.sync_api import expect, sync_playwright
from test_season_auth import make_eddsa_material, mint_token
from werkzeug.serving import make_server

import raceatlas


@pytest.fixture()
def server(app):
    """Run the compiled Flask application in a background thread for browser E2E tests."""
    http_server = make_server("127.0.0.1", 0, app, threaded=True)
    thread = threading.Thread(target=http_server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{http_server.server_port}"
    http_server.shutdown()
    thread.join(timeout=5)


def open_atlas(page, server, *, now="2026-05-10T10:00:00Z"):
    """Freeze civil date, stub offline MapLibre tiles/DEM, and wait for map readiness."""
    set_civil_date(page, now)
    intercept_map(page)
    page.goto(server)
    expect(page.locator(".map-canvas")).to_have_attribute("data-ready", "true", timeout=20000)


@pytest.mark.e2e
def test_fullscreen_map_left_panel_filters_and_multi_start_drawer(seeded, server):
    """Verify full-screen map, retractable left panel preserving camera, and multi-start drawer."""
    with sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page(viewport={"width": 1280, "height": 800}, timezone_id="Europe/Paris")
        open_atlas(page, server)

        box = page.locator(".map-canvas").bounding_box()
        assert box["width"] == 1280
        assert box["height"] == 800
        assert page.locator(".race-drawer").count() == 0

        sidebar = page.locator(".filter-sidebar")
        expect(sidebar).to_be_visible()

        initial_camera = camera(page)

        # Disciplines accordion is open by default: filter by Road and search "Thonon"
        page.get_by_label("Route").check()
        page.get_by_placeholder("Course, commune ou club…").fill("Thonon")
        expect(page.locator(".count-pill")).to_contain_text("3 départs")
        assert camera(page) == initial_camera

        # Collapse panel to compact pill with active badge, then re-expand
        page.get_by_role("button", name="Réduire les filtres").click()
        expect(page.locator(".filter-sidebar")).to_have_count(0)
        open_pill_btn = page.get_by_role("button", name="Filtres 2")
        expect(open_pill_btn).to_be_visible()
        open_pill_btn.click()
        expect(sidebar).to_be_visible()

        # Click the Thonon commune marker (3 starts) and inspect grouped drawer + detail
        thonon_marker = page.locator(".race-marker", has_text="3").first
        expect(thonon_marker).to_be_visible(timeout=10000)
        thonon_marker.click()

        drawer = page.locator(".race-drawer")
        expect(drawer).to_be_visible()
        expect(drawer).to_contain_text("Grand Prix de la Ville de Thonon")
        expect(drawer).to_contain_text("09h00")
        expect(drawer).to_contain_text("13h15")
        expect(drawer).to_contain_text("15h00")

        drawer.get_by_text("GP de Thonon — Élite & Open").click()
        expect(drawer).to_contain_text("UC Thonon")
        expect(drawer).to_contain_text("74 · Haute-Savoie")
        browser.close()


@pytest.mark.e2e
def test_period_slider_map_type_switcher_and_calendar_navigation(seeded, server):
    """Verify top period slider, bottom-right map type & 3D switcher, and calendar auto-collapse."""
    with sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page(viewport={"width": 1280, "height": 800}, timezone_id="Europe/Paris")
        open_atlas(page, server, now="2026-12-07T12:00:00Z")

        initial_camera = camera(page)
        page.get_by_role("button", name="Mois").click()
        expect(page.locator(".period-readout")).to_contain_text("Décembre 2026")
        assert camera(page) == initial_camera

        limit_software_map_framebuffer(page)

        # Open bottom-right MapTypeSwitcher, enable Summit 3D, and switch basemap styles
        page.get_by_role("button", name="Type de carte").click()
        dialog = page.get_by_role("dialog", name="Type de carte et relief")
        expect(dialog).to_be_visible()

        dialog.get_by_role("button", name="▲ Summit 3D").click()
        expect(page.locator(".map-canvas")).to_have_attribute("data-terrain", "summit")
        page.wait_for_function(
            "() => JSON.parse(document.querySelector('.map-canvas').dataset.camera).pitch === 60",
            timeout=20000,
        )

        dialog.get_by_role("button", name="Satellite IGN").click()
        expect(page.locator(".map-canvas")).to_have_attribute("data-basemap", "satellite")
        expect(page.locator(".map-attribution")).to_contain_text("IGN / Géoplateforme")
        expect(page.locator(".race-marker").first).to_be_visible(timeout=10000)

        # Switch to Calendar view: left panel auto-collapses and December 2026 starts render
        page.get_by_role("button", name="Calendrier").click()
        expect(page.locator(".filter-sidebar")).to_have_count(0)
        expect(page.locator(".filter-collapsed-pill")).to_be_visible()
        calendar = page.locator(".calendar-overlay")
        expect(calendar).to_be_visible()
        expect(calendar).to_contain_text("Décembre 2026")
        expect(calendar).to_contain_text("11h00")
        expect(calendar).to_contain_text("15h00")

        # Click Dec 13 cell button to open drawer with all 3 starts
        page.locator('td[data-date="2026-12-13"] .calendar-day-btn').click()
        expect(page.locator(".race-drawer")).to_contain_text("Cyclo-cross de Vaulx-en-Velin")
        browser.close()


@pytest.mark.e2e
def test_neon_auth_sign_in_and_my_season_lifecycle(database, seeded):
    """Verify Neon Auth modal, bookmarking, status/note editing, My Season, and .ics export."""
    private_key, jwks = make_eddsa_material("e2e-key-1")
    token = mint_token(private_key, sub="e2e-rider-1", kid="e2e-key-1")
    flask_app = raceatlas.create_app(
        {
            "TESTING": True,
            "NEON_AUTH_BASE_URL": "https://auth.example.invalid/neondb/auth",
            "NEON_AUTH_JWKS_URL": "https://auth.example.invalid/neondb/auth/.well-known/jwks.json",
            "AUTH_TEST_JWKS": jwks,
        }
    )
    http_server = make_server("127.0.0.1", 0, flask_app, threaded=True)
    thread = threading.Thread(target=http_server.serve_forever, daemon=True)
    thread.start()
    auth_server = f"http://127.0.0.1:{http_server.server_port}"

    try:
        with sync_playwright() as playwright:
            browser = launch(playwright)
            context = browser.new_context(
                viewport={"width": 1280, "height": 800},
                timezone_id="Europe/Paris",
                accept_downloads=True,
            )
            page = context.new_page()
            page.add_init_script(
                f"""
                window.__RACEATLAS_TEST_AUTH__ = {{
                  getSession: async () => {{
                    if (window.sessionStorage.getItem('__test_auth') !== '1') {{
                      return {{ data: null, error: null }};
                    }}
                    return {{
                      data: {{
                        user: {{
                          id: 'e2e-rider-1',
                          name: 'Théo Test',
                          email: 'theo@club.fr',
                        }},
                        session: {{ token: {token!r} }},
                      }},
                      error: null,
                    }};
                  }},
                  getToken: async () => ({{
                    data: {{
                      token:
                        window.sessionStorage.getItem('__test_auth') === '1'
                          ? {token!r}
                          : null,
                    }},
                    error: null,
                  }}),
                  signInEmail: async () => {{
                    window.sessionStorage.setItem('__test_auth', '1');
                    return {{
                      data: {{
                        user: {{
                          id: 'e2e-rider-1',
                          name: 'Théo Test',
                          email: 'theo@club.fr',
                        }},
                      }},
                      error: null,
                    }};
                  }},
                  signOut: async () => {{
                    window.sessionStorage.removeItem('__test_auth');
                    return {{ data: null, error: null }};
                  }},
                }};
                """
            )
            open_atlas(page, auth_server)

            # Account button opens Neon Auth modal while signed out
            page.get_by_role("button", name="Connexion et Ma saison").click()
            auth_dialog = page.get_by_role("dialog", name="Connexion à RaceAtlas")
            expect(auth_dialog).to_be_visible()
            auth_dialog.get_by_label("Adresse e-mail").fill("theo@club.fr")
            auth_dialog.get_by_label("Mot de passe").fill("Secret1234!")
            auth_dialog.get_by_role("button", name="Se connecter").click()

            # Automatically transitions to empty My Season modal after signing in via account icon
            season_dialog = page.get_by_role("dialog", name="Ma saison")
            expect(season_dialog).to_be_visible()
            season_dialog.get_by_role("button", name="Explorer les courses").click()
            expect(season_dialog).to_have_count(0)

            # Filter to Thonon, bookmark a start, and update status + note in detail view
            page.get_by_placeholder("Course, commune ou club…").fill("Thonon")
            expect(page.locator(".count-pill")).to_contain_text("3 départs")
            page.get_by_role("button", name="Liste 3").click()
            drawer = page.locator(".race-drawer")
            expect(drawer).to_be_visible()

            drawer.get_by_role(
                "button", name="Enregistrer GP de Thonon — Élite & Open dans Ma saison"
            ).click()
            expect(drawer).to_contain_text("Intéressé")

            drawer.get_by_text("GP de Thonon — Élite & Open").click()
            drawer.get_by_role("button", name="Inscrit").click()
            expect(drawer).to_contain_text("n’est pas vérifié auprès de la FFC")
            drawer.get_by_label("Note personnelle").fill("Objectif top 10")
            drawer.get_by_role("button", name="Enregistrer la note").click()
            expect(drawer).to_contain_text("Note enregistrée")

            # Reload page: session and saved race persist from PostgreSQL
            page.reload()
            expect(page.locator(".map-canvas")).to_have_attribute(
                "data-ready", "true", timeout=20000
            )

            # Open My Season modal, verify saved race + export .ics, then toggle saved-only filter
            page.get_by_role("button", name="Ma saison et compte").click()
            season_dialog = page.get_by_role("dialog", name="Ma saison")
            expect(season_dialog).to_be_visible()
            expect(season_dialog).to_contain_text("GP de Thonon — Élite & Open")
            expect(season_dialog).to_contain_text("Objectif top 10")

            with page.expect_download() as download_info:
                season_dialog.get_by_role("button", name="Exporter .ics").click()
            assert download_info.value.suggested_filename == "raceatlas-ma-saison.ics"

            season_dialog.get_by_role("button", name="Fermer Ma saison").click()
            page.get_by_role("button", name="Ma saison uniquement 1").click()
            expect(page.locator(".count-pill")).to_contain_text("1 départ")

            # Sign out clears session and removes authenticated controls
            page.get_by_role("button", name="Ma saison et compte").click()
            page.get_by_role("button", name="Déconnexion").click()
            expect(page.get_by_role("button", name="Connexion et Ma saison")).to_be_visible()
            expect(page.get_by_role("button", name="Ma saison uniquement")).to_have_count(0)
            browser.close()
    finally:
        http_server.shutdown()
        thread.join(timeout=5)
        flask_app.extensions["database"].dispose()


@pytest.mark.e2e
def test_pending_save_toasts_and_account_management_lifecycle(database, seeded):
    """Verify deferred save across login, toasts, profile edit, and account deletion purge."""
    private_key, jwks = make_eddsa_material("e2e-key-2")
    token = mint_token(private_key, sub="e2e-rider-2", kid="e2e-key-2")
    flask_app = raceatlas.create_app(
        {
            "TESTING": True,
            "NEON_AUTH_BASE_URL": "https://auth.example.invalid/neondb/auth",
            "NEON_AUTH_JWKS_URL": "https://auth.example.invalid/neondb/auth/.well-known/jwks.json",
            "AUTH_TEST_JWKS": jwks,
        }
    )
    http_server = make_server("127.0.0.1", 0, flask_app, threaded=True)
    thread = threading.Thread(target=http_server.serve_forever, daemon=True)
    thread.start()
    auth_server = f"http://127.0.0.1:{http_server.server_port}"

    try:
        with sync_playwright() as playwright:
            browser = launch(playwright)
            context = browser.new_context(
                viewport={"width": 1280, "height": 800},
                timezone_id="Europe/Paris",
            )
            page = context.new_page()
            page.add_init_script(
                f"""
                window.__RACEATLAS_TEST_AUTH__ = {{
                  getSession: async () => {{
                    if (window.sessionStorage.getItem('__test_auth_2') !== '1') {{
                      return {{ data: null, error: null }};
                    }}
                    const displayName =
                      window.sessionStorage.getItem('__test_name_2') || 'Théo Initial';
                    return {{
                      data: {{
                        user: {{
                          id: 'e2e-rider-2',
                          name: displayName,
                          email: 'theo2@club.fr',
                          emailVerified: true,
                        }},
                        session: {{ token: {token!r} }},
                      }},
                      error: null,
                    }};
                  }},
                  getToken: async () => ({{
                    data: {{
                      token:
                        window.sessionStorage.getItem('__test_auth_2') === '1'
                          ? {token!r}
                          : null,
                    }},
                    error: null,
                  }}),
                  signInEmail: async () => {{
                    window.sessionStorage.setItem('__test_auth_2', '1');
                    return {{
                      data: {{
                        user: {{
                          id: 'e2e-rider-2',
                          name: 'Théo Initial',
                          email: 'theo2@club.fr',
                          emailVerified: true,
                        }},
                      }},
                      error: null,
                    }};
                  }},
                  listAccounts: async () => ({{
                    data: [{{ providerId: 'credential' }}],
                    error: null,
                  }}),
                  updateUserProfile: async ({{ name }}) => {{
                    window.sessionStorage.setItem('__test_name_2', name);
                    return {{ data: {{ user: {{ name }} }}, error: null }};
                  }},
                  deleteAccount: async () => ({{
                    data: {{ success: true }},
                    error: null,
                  }}),
                  signOut: async () => {{
                    window.sessionStorage.removeItem('__test_auth_2');
                    return {{ data: null, error: null }};
                  }},
                }};
                """
            )
            open_atlas(page, auth_server)

            # Signed-out click on star -> sign in -> deferred save runs + toast appears
            page.get_by_placeholder("Course, commune ou club…").fill("Thonon")
            expect(page.locator(".count-pill")).to_contain_text("3 départs")
            page.get_by_role("button", name="Liste 3").click()
            drawer = page.locator(".race-drawer")
            drawer.get_by_role(
                "button", name="Enregistrer GP de Thonon — Élite & Open dans Ma saison"
            ).click()

            auth_dialog = page.get_by_role("dialog", name="Connexion à RaceAtlas")
            expect(auth_dialog).to_be_visible()
            auth_dialog.get_by_label("Adresse e-mail").fill("theo2@club.fr")
            auth_dialog.get_by_label("Mot de passe").fill("Secret1234!")
            auth_dialog.get_by_role("button", name="Se connecter").click()

            expect(page.locator(".toast-card")).to_contain_text("Course ajoutée à Ma saison.")
            expect(drawer).to_contain_text("Intéressé")

            # Open My Season -> switch to Mon compte -> update display name -> delete account
            page.get_by_role("button", name="Ma saison et compte").click()
            modal = page.get_by_role("dialog")
            modal.get_by_role("tab", name="Mon compte").click()
            modal.get_by_label("Nom affiché").fill("Théo Renommé")
            modal.get_by_role("button", name="Enregistrer le nom").click()
            expect(modal).to_contain_text("Nom affiché mis à jour.")

            modal.get_by_label("Confirmez avec votre mot de passe actuel").fill("Secret1234!")
            modal.get_by_role("button", name="Supprimer définitivement mon compte").click()

            expect(page.locator(".toast-card")).to_contain_text(
                "Votre compte et vos courses suivies ont été supprimés."
            )
            expect(page.get_by_role("button", name="Connexion et Ma saison")).to_be_visible()

            # Verify PostgreSQL saved_race table was purged for e2e-rider-2
            season_payload = flask_app.test_client().get(
                "/api/v1/me/season",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert season_payload.get_json()["total"] == 0
            browser.close()
    finally:
        http_server.shutdown()
        thread.join(timeout=5)
        flask_app.extensions["database"].dispose()
