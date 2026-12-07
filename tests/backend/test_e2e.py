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
from werkzeug.serving import make_server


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
