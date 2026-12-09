"""Tests for production Waitress TLS preflight validation and compiled SPA serving."""

from pathlib import Path

import pytest
from sqlalchemy.engine import URL, make_url
from waitress.adjustments import Adjustments

import raceatlas
from raceatlas import serve


@pytest.fixture()
def hosting_env(tmp_path):
    """Provide a valid synthetic production hosting configuration for preflight tests."""
    certificate = tmp_path / "synthetic-ca.pem"
    certificate.write_text("synthetic nonempty CA placeholder", encoding="utf-8")
    url = URL.create(
        "postgresql+psycopg",
        username="synthetic-db-user",
        password="synthetic-db-password",
        host="127.0.0.1",
        port=1,
        database="synthetic-hosting",
        query={"sslmode": "verify-full", "sslrootcert": str(certificate)},
    )
    return {
        "RACEATLAS_ENV": "production",
        "DATABASE_URL": url.render_as_string(hide_password=False),
        "PORT": "10000",
    }


def test_production_preflight_accepts_verified_tls(hosting_env):
    """Allow Waitress startup when RACEATLAS_ENV, TLS CA, and port are valid."""
    assert serve.load_port(hosting_env) == 10000


@pytest.mark.parametrize(
    "key,value",
    [
        ("RACEATLAS_ENV", None),
        ("RACEATLAS_ENV", "local"),
        ("DATABASE_URL", None),
        ("DATABASE_URL", "malformed-synthetic-secret"),
        ("PORT", None),
        ("PORT", "0"),
        ("PORT", "65536"),
        ("PORT", "18012"),
        ("PORT", "18013"),
        ("PORT", "19099"),
        ("PORT", "10000.5"),
    ],
)
def test_invalid_hosting_environment_is_rejected_without_leaking_secrets(
    hosting_env, monkeypatch, key, value
):
    """Reject invalid hosting config before creating the app and redact secret values."""
    if value is None:
        hosting_env.pop(key)
    else:
        hosting_env[key] = value
    called = []
    original = serve.load_port
    monkeypatch.setattr(serve, "create_app", lambda: called.append(True))
    monkeypatch.setattr(serve, "load_port", lambda: original(hosting_env))
    with pytest.raises(SystemExit) as failure:
        serve.main()
    assert not called
    assert "malformed-synthetic-secret" not in str(failure.value)
    assert hosting_env.get("DATABASE_URL", "not-a-url") not in str(failure.value)


@pytest.mark.parametrize("mode", [None, "", "disable", "prefer", "require", "verify-ca"])
def test_missing_or_weaker_tls_is_rejected(hosting_env, mode):
    """Require sslmode=verify-full in production hosting environments."""
    url = make_url(hosting_env["DATABASE_URL"])
    query = dict(url.query)
    query.pop("sslmode")
    if mode is not None:
        query["sslmode"] = mode
    hosting_env["DATABASE_URL"] = url.set(query=query).render_as_string(hide_password=False)
    with pytest.raises(serve.HostingConfigError, match="sslmode=verify-full"):
        serve.load_port(hosting_env)


def test_compiled_spa_serves_index_with_csp_headers(database):
    """Serve compiled frontend index.html with frame-ancestors and nosniff headers."""
    dist = Path(raceatlas.__file__).resolve().parents[1] / "frontend" / "dist"
    if not (dist / "index.html").is_file():
        pytest.skip("frontend/dist is not built yet")
    flask_app = raceatlas.create_app({"TESTING": True})
    try:
        response = flask_app.test_client().get("/")
        assert response.status_code == 200
        assert response.headers["X-Frame-Options"] == "DENY"
        assert response.headers["Content-Security-Policy"] == "frame-ancestors 'none'"
        assert response.headers["Cache-Control"] == "no-cache"
    finally:
        flask_app.extensions["database"].dispose()


def test_waitress_options_accepts_https_reverse_proxy_headers():
    """Configure Waitress to honor only X-Forwarded-Proto behind an HTTPS proxy."""
    options = serve.waitress_options(10000)
    adj = Adjustments(**options)
    assert adj.host == "0.0.0.0"
    assert adj.port == 10000
    assert adj.threads == 4
    assert adj.url_scheme == "https"
    assert adj.trusted_proxy == "*"
    assert adj.trusted_proxy_count == 1
    assert adj.trusted_proxy_headers == {"x-forwarded-proto"}
    assert adj.clear_untrusted_proxy_headers is True


def test_main_passes_waitress_options_to_run_waitress(hosting_env, monkeypatch):
    """Verify serve.main() passes waitress_options(port) to Waitress."""
    captured = {}
    fake_app = object()
    monkeypatch.setattr(serve, "load_port", lambda: 10000)
    monkeypatch.setattr(serve, "create_app", lambda: fake_app)
    monkeypatch.setattr(
        serve,
        "run_waitress",
        lambda app, **kwargs: captured.update({"app": app, "kwargs": kwargs}),
    )

    serve.main()

    assert captured["app"] is fake_app
    assert captured["kwargs"] == serve.waitress_options(10000)
