"""Unit tests for CI draft/integrated selection and shard planning."""

from pathlib import Path

from ops.ci_selection import command, plan, validation_mode

AVAILABLE = {
    "tests/backend/test_foundation.py",
    "tests/backend/test_catalog.py",
    "tests/backend/test_seed.py",
    "tests/backend/test_hosting.py",
    "tests/backend/test_ci_selection.py",
    "tests/backend/test_e2e.py",
}


def test_draft_pr_selects_development_and_targets_known_seams():
    """Run targeted seams on Draft PRs unless ci:full label is present."""
    draft = {"pull_request": {"draft": True, "labels": []}}
    assert validation_mode("pull_request", draft) == "development"
    selected = plan("pull_request", draft, ["raceatlas/seed.py"], AVAILABLE)
    assert selected["backend"] == "targeted"
    assert selected["shards"]["backend"] == ["tests/backend/test_seed.py"]
    assert selected["shards"]["e2e_discovery"] == []


def test_ready_or_ci_full_requires_all_shards():
    """Require full suite across both backend and browser shards in integrated mode."""
    full = {"pull_request": {"draft": True, "labels": [{"name": "ci:full"}]}}
    selected = plan("pull_request", full, ["README.md"], AVAILABLE)
    assert selected["mode"] == "integrated"
    assert selected["backend"] == "full"
    assert selected["e2e_discovery_browser"] is True
    assert "tests/backend/test_e2e.py" in selected["shards"]["e2e_discovery"]
    assert "tests/backend/test_hosting.py" in selected["shards"]["e2e_discovery"]
    assert command(selected, Path("junit.xml"), shard="backend") is not None
