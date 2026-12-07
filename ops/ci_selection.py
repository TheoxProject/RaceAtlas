"""Conservative draft CI test selection; integrated mode always runs the full suite."""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

SEAMS = {
    "raceatlas/__init__.py": {"test_foundation.py", "test_hosting.py", "test_season_auth.py"},
    "raceatlas/auth.py": {"test_season_auth.py"},
    "raceatlas/season/queries.py": {"test_season_auth.py"},
    "raceatlas/catalog/queries.py": {"test_catalog.py"},
    "raceatlas/catalog/validation.py": {"test_catalog.py"},
    "raceatlas/catalog/serializers.py": {"test_catalog.py"},
    "raceatlas/seed.py": {"test_seed.py"},
    "ops/ci_selection.py": {"test_ci_selection.py"},
    ".github/workflows/ci.yml": {"test_ci_selection.py"},
}
BROWSER = {"test_e2e.py"}
COMPILED_FRONTEND_TESTS = {"tests/backend/test_hosting.py"}
SHARDS = ("backend", "e2e_discovery")
TEST = re.compile(r"tests/backend/test_[A-Za-z0-9_]+\.py\Z")


def is_browser_test(path: str) -> bool:
    """Return True if the test file requires Playwright Chromium."""
    name = Path(path).name
    return name in BROWSER or name.endswith("_e2e.py")


def playwright_version(constraints_path=Path("constraints.txt")) -> str:
    """Read the pinned Playwright package spec from constraints.txt."""
    path = Path(constraints_path)
    if not path.is_file():
        return "unknown"
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if line.startswith("playwright=="):
            return line
    return "unknown"


def validation_mode(event_name: str, event: dict) -> str:
    """Return 'development' for Draft PRs without ci:full, otherwise 'integrated'."""
    pr = event.get("pull_request", {})
    labels = pr.get("labels", [])
    full = any(
        isinstance(label, dict) and str(label.get("name", "")).lower() == "ci:full"
        for label in labels
    )
    return (
        "development"
        if event_name == "pull_request" and pr.get("draft") is True and not full
        else "integrated"
    )


def select_backend(paths, available):
    """Select targeted backend tests for known seams or fall back to full suite."""
    selected = set()
    for path in set(paths):
        if path == "tests/backend/conftest.py" or path in {
            "requirements.txt",
            "requirements-dev.txt",
            "constraints.txt",
            "frontend/package.json",
            "frontend/pnpm-lock.yaml",
            ".env.example",
        }:
            return {"backend": "full", "tests": [], "reason": "shared-config-or-dependencies"}
        if path in SEAMS:
            selected.update("tests/backend/" + name for name in SEAMS[path])
        elif TEST.fullmatch(path):
            selected.add(path)
        elif path.startswith("frontend/src/") or path == "frontend/index.html":
            selected.update("tests/backend/" + name for name in BROWSER)
        elif path.startswith("docs/") or path in {"AGENTS.md", "README.md", "ARCHITECTURE.md"}:
            continue
        else:
            return {"backend": "full", "tests": [], "reason": "unclassified-change"}
    if not selected.issubset(available):
        return {"backend": "full", "tests": [], "reason": "missing-seam"}
    return {
        "backend": "targeted" if selected else "none",
        "tests": sorted(selected),
        "reason": "known-seams" if selected else "docs-only-or-empty",
    }


def changed_paths(base: str, head: str) -> list[str]:
    """Return paths changed between base and head git commits."""
    if not re.fullmatch(r"[a-f0-9]{40}", base) or not re.fullmatch(r"[a-f0-9]{40}", head):
        raise ValueError("Missing verified base/head SHA")
    present = subprocess.run(["git", "cat-file", "-e", base + "^{commit}"], capture_output=True)
    if present.returncode:
        subprocess.run(["git", "fetch", "--no-tags", "--depth=1", "origin", base], check=True)
    result = subprocess.run(
        ["git", "diff", "--name-only", "-z", base, head], check=True, capture_output=True
    )
    return result.stdout.decode("utf-8").rstrip("\0").split("\0") if result.stdout else []


def shard_tests(selection: dict, available: set[str]) -> dict:
    """Split selected tests across pure backend and browser E2E shards."""
    if selection.get("backend") == "full":
        target = sorted(available)
    elif selection.get("backend") == "targeted":
        target = sorted(selection.get("tests", []))
    else:
        target = []
    e2e_discovery = [
        path for path in target if is_browser_test(path) or path in COMPILED_FRONTEND_TESTS
    ]
    pure_backend = [path for path in target if path not in set(e2e_discovery)]
    return {"backend": pure_backend, "e2e_discovery": e2e_discovery}


def plan(event_name: str, event: dict, paths, available: set[str]) -> dict:
    """Compute the full CI execution plan and shard outputs."""
    mode = validation_mode(event_name, event)
    selection = (
        {"backend": "full", "tests": [], "reason": "required-integration"}
        if mode == "integrated"
        else select_backend(paths, available)
    )
    shards = shard_tests(selection, available)
    selection["mode"] = mode
    selection["browser"] = selection["backend"] == "full" or any(
        is_browser_test(path) for path in selection["tests"]
    )
    selection["shards"] = shards
    selection["e2e_discovery_browser"] = any(
        is_browser_test(path) for path in shards["e2e_discovery"]
    )
    return selection


def command(selection: dict, junit: Path, shard: str | None = None):
    """Build the pytest command list for a selection plan or shard."""
    if selection.get("mode") not in {"development", "integrated"} or selection.get(
        "backend"
    ) not in {"full", "targeted", "none"}:
        raise ValueError("Invalid validation mode")
    if selection["mode"] == "integrated" and selection["backend"] != "full":
        raise ValueError("Integration cannot select a partial suite")
    if shard is not None:
        if shard not in SHARDS:
            raise ValueError("Invalid shard name")
        tests = selection.get("shards", {}).get(shard, [])
        if selection["mode"] == "integrated" and not tests:
            raise ValueError("Integration shard cannot be empty")
        if not tests:
            return None
        if any(not isinstance(path, str) or not TEST.fullmatch(path) for path in tests):
            raise ValueError("Invalid shard test path")
        return [sys.executable, "-m", "pytest", "-v", "--junitxml=" + str(junit)] + tests
    if selection["backend"] == "none":
        return None
    tests = selection.get("tests", [])
    return [sys.executable, "-m", "pytest", "-v", "--junitxml=" + str(junit)] + (
        tests if selection["backend"] == "targeted" else []
    )


def main() -> int:
    """CLI entrypoint for planning and running CI backend test shards."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", type=Path)
    parser.add_argument("--run", type=Path)
    parser.add_argument("--junit", type=Path)
    parser.add_argument("--shard")
    args = parser.parse_args()
    if args.run:
        selected = json.loads(args.run.read_text(encoding="utf-8"))
        argv = command(selected, args.junit, shard=args.shard)
        if argv is None:
            print("Development: no backend selected (docs-only/empty); not an integration gate.")
            return 0
        return subprocess.run(argv).returncode
    if not args.plan:
        parser.error("--plan or --run is required")
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    event_name = os.environ["GITHUB_EVENT_NAME"]
    mode = validation_mode(event_name, event)
    paths = (
        changed_paths(os.environ.get("PR_BASE_SHA", ""), os.environ["EXPECTED_SOURCE_SHA"])
        if mode == "development"
        else []
    )
    available = {
        p.as_posix()
        for p in Path("tests/backend").glob("test_*.py")
        if p.is_file() and not p.is_symlink()
    }
    selected = plan(event_name, event, paths, available)
    args.plan.write_text(json.dumps(selected, indent=2) + "\n", encoding="utf-8")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        for key in ("mode", "backend", "reason", "browser", "e2e_discovery_browser"):
            print(f"{key}={str(selected[key]).lower()}", file=output)
        for shard in SHARDS:
            print(f"run_{shard}={str(bool(selected['shards'][shard])).lower()}", file=output)
        print(f"playwright_version={playwright_version()}", file=output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
