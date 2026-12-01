import sys
from pathlib import Path

import pytest

from ops.ci_selection import (
    ACCOUNTS_E2E_FILE,
    BROWSER,
    E2E_ACCOUNTS_1_EXPR,
    E2E_ACCOUNTS_2_EXPR,
    SEAMS,
    SHARDS,
    command,
    plan,
    playwright_version,
    select_backend,
    validation_mode,
)

AVAILABLE = {"tests/backend/" + name for names in SEAMS.values() for name in names} | {
    "tests/backend/" + name for name in BROWSER
}
DRAFT = {"pull_request": {"draft": True, "labels": []}}


def test_draft_documents_are_explicit_no_backend_and_never_integrated():
    selected = plan(
        "pull_request", DRAFT, ["docs/lot-7/accounts-ui-mission.md", "AGENTS.md"], AVAILABLE
    )
    assert selected["mode"] == "development" and selected["backend"] == "none"
    assert command(selected, "report.xml") is None


@pytest.mark.parametrize(
    "event,body",
    [
        ("push", {}),
        ("pull_request", {"pull_request": {"draft": False}}),
        ("pull_request", {"pull_request": {"draft": True, "labels": [{"name": "ci:full"}]}}),
        ("pull_request", {"pull_request": {"draft": True, "labels": [{"name": "CI:FULL"}]}}),
    ],
)
def test_integration_gate_always_runs_all_backend_even_docs(event, body):
    selected = plan(event, body, ["README.md"], AVAILABLE)
    assert (
        selected["mode"] == "integrated" and selected["backend"] == "full" and selected["browser"]
    )
    assert command(selected, "report.xml")[-1] == "--junitxml=report.xml"


def test_known_http_and_frontend_seams_include_browsers_and_new_tests():
    available = AVAILABLE | {"tests/backend/test_new_feature.py"}
    selected = plan(
        "pull_request",
        DRAFT,
        ["raceatlas/auth/csrf.py", "frontend/src/App.jsx", "tests/backend/test_new_feature.py"],
        available,
    )
    assert selected["mode"] == "development" and selected["backend"] == "targeted"
    assert {"tests/backend/" + name for name in BROWSER}.issubset(selected["tests"])
    assert "tests/backend/test_auth_http_foundation.py" in selected["tests"]
    assert "tests/backend/test_new_feature.py" in selected["tests"]
    assert selected["browser"]


@pytest.mark.parametrize(
    "path",
    [
        "raceatlas/auth/core.py",
        "raceatlas/models.py",
        "migrations/versions/new.py",
        "tests/backend/conftest.py",
        "requirements-dev.txt",
        "frontend/pnpm-lock.yaml",
        "frontend/vite.config.js",
        "frontend/.npmrc",
        "unexpected/file",
    ],
)
def test_unknown_runtime_or_shared_config_falls_back_full_but_not_integrated(path):
    selected = plan("pull_request", DRAFT, [path], AVAILABLE)
    assert (
        selected["backend"] == "full" and selected["mode"] == "development" and selected["browser"]
    )


def test_missing_deleted_seam_and_unsafe_argv_cannot_skip():
    assert select_backend(["raceatlas/auth/csrf.py"], set())["backend"] == "full"
    with pytest.raises(ValueError):
        command(
            {"mode": "integrated", "backend": "targeted", "tests": ["tests/backend/test_new.py"]},
            "x.xml",
        )
    with pytest.raises(ValueError):
        command({"mode": "development", "backend": "targeted", "tests": ["--override"]}, "x.xml")


def test_real_seams_exist_and_workflow_retains_full_gate_and_guards():
    actual = {path.as_posix() for path in Path("tests/backend").glob("test_*.py")}
    assert AVAILABLE.issubset(actual)
    workflow = Path(".github/workflows/ci.yml").read_text(encoding="utf-8")
    for event in ("labeled", "unlabeled", "ready_for_review", "converted_to_draft"):
        assert event in workflow
    assert "persist-credentials: false" in workflow and "contents: read" in workflow
    assert "pull_request_target" not in workflow
    assert "raceatlas-check-source.sh" in workflow and "ci:full" in workflow
    assert validation_mode("pull_request", DRAFT) == "development"


def test_browser_set_covers_all_five_e2e_suites():
    assert BROWSER == {
        "test_e2e.py",
        "test_calendar_e2e.py",
        "test_accounts_ui_e2e.py",
        "test_notifications_ui_e2e.py",
        "test_map_altitude_regression.py",
    }


def test_integrated_shards_partition_all_available_disjointly():
    available = AVAILABLE | {"tests/backend/test_extra.py", "tests/backend/test_extra_e2e.py"}
    selected = plan("push", {}, ["README.md"], available)
    shards = selected["shards"]
    assert set(shards) == set(SHARDS)
    primary_sharded = [
        path
        for name in ("backend_1", "backend_2", "e2e_accounts_1", "e2e_discovery")
        for path in shards[name]
    ]
    assert len(primary_sharded) == len(set(primary_sharded))
    all_sharded = {path for name in SHARDS for path in shards[name]}
    assert all_sharded == available
    for name in SHARDS:
        assert shards[name] == sorted(shards[name])
    assert shards["e2e_accounts_1"] == [
        "tests/backend/test_accounts_ui_e2e.py",
        "tests/backend/test_notifications_ui_e2e.py",
    ]
    assert shards["e2e_accounts_2"] == [ACCOUNTS_E2E_FILE]
    assert set(shards["e2e_discovery"]) == {
        "tests/backend/test_calendar_e2e.py",
        "tests/backend/test_e2e.py",
        "tests/backend/test_extra_e2e.py",
        "tests/backend/test_hosting.py",
        "tests/backend/test_map_altitude_regression.py",
    }
    assert "tests/backend/test_extra.py" in (shards["backend_1"] + shards["backend_2"])
    assert abs(len(shards["backend_1"]) - len(shards["backend_2"])) <= 1
    assert selected["e2e_accounts_1_browser"] is True
    assert selected["e2e_accounts_2_browser"] is True
    assert selected["e2e_discovery_browser"] is True


def test_draft_hosting_only_targets_e2e_discovery_without_browser():
    available = AVAILABLE | {"tests/backend/test_hosting.py"}
    selected = plan("pull_request", DRAFT, ["tests/backend/test_hosting.py"], available)
    assert selected["mode"] == "development"
    assert selected["backend"] == "targeted"
    assert selected["browser"] is False
    assert selected["shards"] == {
        "backend_1": [],
        "backend_2": [],
        "e2e_accounts_1": [],
        "e2e_accounts_2": [],
        "e2e_discovery": ["tests/backend/test_hosting.py"],
    }
    assert selected["e2e_accounts_1_browser"] is False
    assert selected["e2e_accounts_2_browser"] is False
    assert selected["e2e_discovery_browser"] is False


def test_command_shard_validation_and_execution():
    selected = plan("push", {}, [], AVAILABLE)
    argv = command(selected, "b1.xml", shard="backend_1")
    assert argv[:4] == [sys.executable, "-m", "pytest", "-v"]
    assert argv[4] == "--junitxml=b1.xml"
    assert argv[5:] == selected["shards"]["backend_1"]

    assert E2E_ACCOUNTS_1_EXPR == f"test_notifications_ui_e2e or not ({E2E_ACCOUNTS_2_EXPR})"
    argv_acc1 = command(selected, "a1.xml", shard="e2e_accounts_1")
    assert argv_acc1[5:7] == ["-k", E2E_ACCOUNTS_1_EXPR]
    assert argv_acc1[7:] == selected["shards"]["e2e_accounts_1"]
    argv_acc2 = command(selected, "a2.xml", shard="e2e_accounts_2")
    assert argv_acc2[5:7] == ["-k", E2E_ACCOUNTS_2_EXPR]
    assert argv_acc2[7:] == [ACCOUNTS_E2E_FILE]

    notif_only = plan(
        "pull_request",
        DRAFT,
        ["tests/backend/test_notifications_ui_e2e.py"],
        AVAILABLE,
    )
    assert command(notif_only, "a1.xml", shard="e2e_accounts_1")[5:] == [
        "tests/backend/test_notifications_ui_e2e.py"
    ]
    assert command(notif_only, "a2.xml", shard="e2e_accounts_2") is None

    docs_draft = plan("pull_request", DRAFT, ["README.md"], AVAILABLE)
    assert command(docs_draft, "b1.xml", shard="backend_1") is None

    with pytest.raises(ValueError):
        command(selected, "x.xml", shard="unknown")
    with pytest.raises(ValueError):
        command({"mode": "integrated", "backend": "full"}, "x.xml", shard="backend_1")
    with pytest.raises(ValueError):
        command(
            {
                "mode": "integrated",
                "backend": "full",
                "shards": {
                    "backend_1": ["tests/backend/test_foundation.py"],
                    "backend_2": ["tests/backend/test_catalog.py"],
                    "e2e_accounts_1": [],
                    "e2e_accounts_2": [ACCOUNTS_E2E_FILE],
                    "e2e_discovery": ["tests/backend/test_e2e.py"],
                },
            },
            "x.xml",
            shard="e2e_accounts_1",
        )
    with pytest.raises(ValueError):
        command(
            {
                "mode": "development",
                "backend": "targeted",
                "shards": {
                    "backend_1": ["--override"],
                    "backend_2": [],
                    "e2e_accounts_1": [],
                    "e2e_accounts_2": [],
                    "e2e_discovery": [],
                },
            },
            "x.xml",
            shard="backend_1",
        )


def test_playwright_version_reads_constraints(tmp_path):
    assert playwright_version(Path("constraints.txt")) == "playwright==1.56.0"
    assert playwright_version(tmp_path / "missing.txt") == "unknown"
    empty = tmp_path / "empty.txt"
    empty.write_text("Flask==3.1.2\n", encoding="utf-8")
    assert playwright_version(empty) == "unknown"


def test_workflow_parallel_shards_tmpfs_and_playwright_cache():
    workflow = Path(".github/workflows/ci.yml").read_text(encoding="utf-8")
    for event in (
        "opened",
        "synchronize",
        "reopened",
        "labeled",
        "unlabeled",
        "ready_for_review",
        "converted_to_draft",
    ):
        assert event in workflow
    assert "persist-credentials: false" in workflow
    assert "contents: read" in workflow
    assert "pull_request_target" not in workflow
    assert "raceatlas-check-source.sh" in workflow
    assert "ci:full" in workflow
    assert "postgres:17.11-alpine" in workflow
    assert "--tmpfs /var/lib/postgresql/data:rw" in workflow
    assert "actions/cache@v4" in workflow
    assert "playwright-chromium-ubuntu-24.04-" in workflow
    for job in (
        "plan:",
        "static-frontend:",
        "backend-1:",
        "backend-2:",
        "e2e-accounts-1:",
        "e2e-accounts-2:",
        "e2e-discovery:",
        "integrated:",
    ):
        assert f"\n  {job}\n" in workflow
    for shard in SHARDS:
        assert f"--shard {shard}" in workflow
    expected_needs = (
        "needs: [plan, static-frontend, backend-1, backend-2, "
        "e2e-accounts-1, e2e-accounts-2, e2e-discovery]"
    )
    assert expected_needs in workflow
