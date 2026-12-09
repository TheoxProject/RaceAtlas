"""Tests for Neon Auth EdDSA JWT/JWKS verification, origin checks, and My Season CRUD."""

import base64
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy.orm import Session

import raceatlas
from raceatlas.models import Race


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def make_eddsa_material(kid: str = "test-key-1"):
    """Generate an ephemeral Ed25519 keypair and matching JWKS document."""
    private_key = Ed25519PrivateKey.generate()
    public_bytes = private_key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
    jwks = {
        "keys": [
            {
                "kty": "OKP",
                "crv": "Ed25519",
                "alg": "EdDSA",
                "use": "sig",
                "kid": kid,
                "x": _b64url(public_bytes),
            }
        ]
    }
    return private_key, jwks


def mint_token(
    private_key: Ed25519PrivateKey,
    *,
    sub: str = "user-1",
    iss: str = "https://auth.example.invalid/neondb/auth",
    exp_offset_seconds: int = 300,
    kid: str = "test-key-1",
) -> str:
    """Create a signed EdDSA JWT for testing."""
    now = datetime.now(UTC)
    payload = {
        "sub": sub,
        "iss": iss,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=exp_offset_seconds)).timestamp()),
    }
    return jwt.encode(payload, private_key, algorithm="EdDSA", headers={"kid": kid})


@pytest.fixture()
def auth_keys():
    """Return ephemeral Ed25519 private key and public JWKS."""
    return make_eddsa_material()


@pytest.fixture()
def auth_client(database, auth_keys):
    """Return a Flask test client configured with test Neon Auth JWKS."""
    _, jwks = auth_keys
    flask_app = raceatlas.create_app(
        {
            "TESTING": True,
            "NEON_AUTH_BASE_URL": "https://auth.example.invalid/neondb/auth",
            "NEON_AUTH_JWKS_URL": "https://auth.example.invalid/neondb/auth/.well-known/jwks.json",
            "AUTH_TEST_JWKS": jwks,
        }
    )
    try:
        yield flask_app.test_client()
    finally:
        flask_app.extensions["database"].dispose()


def test_auth_config_reports_enabled_and_disabled(database, client, auth_client):
    """Expose non-secret Neon Auth config accurately depending on environment settings."""
    disabled_res = client.get("/api/v1/auth/config")
    assert disabled_res.status_code == 200
    assert disabled_res.get_json() == {
        "contract_version": "2.0.0",
        "enabled": False,
        "base_url": None,
        "providers": {"email_password": False, "google": False},
    }

    enabled_res = auth_client.get("/api/v1/auth/config")
    assert enabled_res.status_code == 200
    assert enabled_res.get_json() == {
        "contract_version": "2.0.0",
        "enabled": True,
        "base_url": "https://auth.example.invalid/neondb/auth",
        "providers": {"email_password": True, "google": True},
    }


def test_season_endpoints_reject_invalid_tokens_and_cross_origin(seeded, auth_client, auth_keys):
    """Reject missing, expired, wrong-issuer, wrong-alg, and cross-origin requests."""
    private_key, _ = auth_keys
    other_key, _ = make_eddsa_material("other-key")

    assert auth_client.get("/api/v1/me/season").status_code == 401

    expired = mint_token(private_key, exp_offset_seconds=-30)
    assert (
        auth_client.get(
            "/api/v1/me/season",
            headers={"Authorization": f"Bearer {expired}"},
        ).status_code
        == 401
    )

    wrong_sig = mint_token(other_key, kid="test-key-1")
    assert (
        auth_client.get(
            "/api/v1/me/season",
            headers={"Authorization": f"Bearer {wrong_sig}"},
        ).status_code
        == 401
    )

    wrong_issuer = mint_token(private_key, iss="https://evil.example.invalid")
    assert (
        auth_client.get(
            "/api/v1/me/season",
            headers={"Authorization": f"Bearer {wrong_issuer}"},
        ).status_code
        == 401
    )

    hs_token = jwt.encode(
        {"sub": "user-1", "exp": 4102444800},
        "secret",
        algorithm="HS256",
    )
    assert (
        auth_client.get(
            "/api/v1/me/season",
            headers={"Authorization": f"Bearer {hs_token}"},
        ).status_code
        == 401
    )

    valid = mint_token(private_key, sub="user-1")
    cross_origin = auth_client.put(
        "/api/v1/me/season/demo-thonon-access",
        json={"status": "planned"},
        headers={
            "Authorization": f"Bearer {valid}",
            "Origin": "https://evil.example.invalid",
        },
    )
    assert cross_origin.status_code == 403

    cross_site_fetch = auth_client.delete(
        "/api/v1/me/season/demo-thonon-access",
        headers={
            "Authorization": f"Bearer {valid}",
            "Sec-Fetch-Site": "cross-site",
        },
    )
    assert cross_site_fetch.status_code == 403


def test_season_crud_isolation_and_cascade(database, seeded, auth_client, auth_keys):
    """Verify full per-user CRUD lifecycle, field validation, user isolation, and race cascade."""
    private_key, _ = auth_keys
    user_a = {"Authorization": f"Bearer {mint_token(private_key, sub='user-a')}"}
    user_b = {"Authorization": f"Bearer {mint_token(private_key, sub='user-b')}"}

    empty = auth_client.get("/api/v1/me/season", headers=user_a)
    assert empty.status_code == 200
    assert empty.get_json() == {
        "contract_version": "2.0.0",
        "total": 0,
        "counts": {"interested": 0, "planned": 0, "registered": 0, "completed": 0},
        "items": [],
    }

    # Create first saved race (default interested)
    created = auth_client.put(
        "/api/v1/me/season/demo-thonon-elite-open",
        json={},
        headers=user_a,
    )
    assert created.status_code == 201
    assert created.get_json()["status"] == "interested"
    assert created.get_json()["note"] is None

    # Partial update: set note while preserving existing status
    updated_note = auth_client.put(
        "/api/v1/me/season/demo-thonon-elite-open",
        json={"note": "  Objectif top 10  "},
        headers=user_a,
    )
    assert updated_note.status_code == 200
    assert updated_note.get_json()["status"] == "interested"
    assert updated_note.get_json()["note"] == "Objectif top 10"

    # Partial update: set status while preserving note
    updated_status = auth_client.put(
        "/api/v1/me/season/demo-thonon-elite-open",
        json={"status": "registered"},
        headers=user_a,
    )
    assert updated_status.status_code == 200
    assert updated_status.get_json()["status"] == "registered"
    assert updated_status.get_json()["note"] == "Objectif top 10"

    # Validation checks
    bad_status = auth_client.put(
        "/api/v1/me/season/demo-thonon-elite-open",
        json={"status": "dns"},
        headers=user_a,
    )
    assert bad_status.status_code == 400
    assert bad_status.get_json()["code"] == "invalid_season_input"

    long_note = auth_client.put(
        "/api/v1/me/season/demo-thonon-elite-open",
        json={"note": "a" * 501},
        headers=user_a,
    )
    assert long_note.status_code == 400

    missing_race = auth_client.put(
        "/api/v1/me/season/does-not-exist",
        json={"status": "planned"},
        headers=user_a,
    )
    assert missing_race.status_code == 404

    # Add a second race for user-a and verify user-b stays isolated
    second = auth_client.put(
        "/api/v1/me/season/demo-thonon-access",
        json={"status": "planned", "note": "Avec le club"},
        headers=user_a,
    )
    assert second.status_code == 201

    list_a = auth_client.get("/api/v1/me/season", headers=user_a).get_json()
    assert list_a["total"] == 2
    assert list_a["counts"] == {"interested": 0, "planned": 1, "registered": 1, "completed": 0}
    assert [item["race_id"] for item in list_a["items"]] == [
        "demo-thonon-access",
        "demo-thonon-elite-open",
    ]

    list_b = auth_client.get("/api/v1/me/season", headers=user_b).get_json()
    assert list_b["total"] == 0

    # User-b deleting user-a's race does not affect user-a
    auth_client.delete("/api/v1/me/season/demo-thonon-access", headers=user_b)
    assert auth_client.get("/api/v1/me/season", headers=user_a).get_json()["total"] == 2

    # User-a deletes one race idempotently
    deleted = auth_client.delete("/api/v1/me/season/demo-thonon-access", headers=user_a)
    assert deleted.status_code == 200
    assert deleted.get_json()["deleted"] is True
    assert (
        auth_client.delete("/api/v1/me/season/demo-thonon-access", headers=user_a).status_code
        == 200
    )
    assert auth_client.get("/api/v1/me/season", headers=user_a).get_json()["total"] == 1

    # Cascade delete when underlying Race is deleted
    with Session(database) as db_session, db_session.begin():
        race = db_session.get(Race, "demo-thonon-elite-open")
        db_session.delete(race)
    assert auth_client.get("/api/v1/me/season", headers=user_a).get_json()["total"] == 0


def test_same_origin_accepts_https_origin_under_https_scheme_and_rejects_downgrade(
    seeded, auth_client, auth_keys
):
    """Accept same-origin HTTPS requests when Waitress sets HTTPS, and block HTTP downgrade."""
    private_key, _ = auth_keys
    token = mint_token(private_key, sub="https-user")

    accepted = auth_client.put(
        "/api/v1/me/season/demo-thonon-access",
        base_url="https://raceatlas.onrender.com",
        json={"status": "interested"},
        headers={
            "Authorization": f"Bearer {token}",
            "Origin": "https://raceatlas.onrender.com",
            "Sec-Fetch-Site": "same-origin",
        },
    )
    assert accepted.status_code == 201

    unauth_probe = auth_client.put(
        "/api/v1/me/season/nonexistent-probe",
        base_url="https://raceatlas.onrender.com",
        headers={
            "Origin": "https://raceatlas.onrender.com",
            "Sec-Fetch-Site": "same-origin",
        },
    )
    assert unauth_probe.status_code == 401

    downgraded = auth_client.put(
        "/api/v1/me/season/demo-thonon-access",
        base_url="https://raceatlas.onrender.com",
        json={"status": "planned"},
        headers={
            "Authorization": f"Bearer {token}",
            "Origin": "http://raceatlas.onrender.com",
            "Sec-Fetch-Site": "same-origin",
        },
    )
    assert downgraded.status_code == 403

    foreign = auth_client.put(
        "/api/v1/me/season/demo-thonon-access",
        base_url="https://raceatlas.onrender.com",
        json={"status": "planned"},
        headers={
            "Authorization": f"Bearer {token}",
            "Origin": "https://evil.example.invalid",
            "Sec-Fetch-Site": "cross-site",
        },
    )
    assert foreign.status_code == 403


def test_clear_season_deletes_only_authenticated_users_races_idempotently(
    seeded, auth_client, auth_keys
):
    """DELETE /api/v1/me/season enforces auth/origin and purges only the caller's saved races."""
    private_key, _ = auth_keys
    user_a = {"Authorization": f"Bearer {mint_token(private_key, sub='clear-user-a')}"}
    user_b = {"Authorization": f"Bearer {mint_token(private_key, sub='clear-user-b')}"}

    assert auth_client.delete("/api/v1/me/season").status_code == 401
    assert (
        auth_client.delete(
            "/api/v1/me/season",
            headers={**user_a, "Origin": "https://evil.example.invalid"},
        ).status_code
        == 403
    )

    auth_client.put("/api/v1/me/season/demo-thonon-access", json={}, headers=user_a)
    auth_client.put("/api/v1/me/season/demo-thonon-elite-open", json={}, headers=user_a)
    auth_client.put("/api/v1/me/season/demo-thonon-access", json={}, headers=user_b)

    cleared = auth_client.delete("/api/v1/me/season", headers=user_a)
    assert cleared.status_code == 200
    assert cleared.get_json() == {"contract_version": "2.0.0", "deleted_count": 2}
    assert auth_client.get("/api/v1/me/season", headers=user_a).get_json()["total"] == 0
    assert auth_client.get("/api/v1/me/season", headers=user_b).get_json()["total"] == 1

    idempotent = auth_client.delete("/api/v1/me/season", headers=user_a)
    assert idempotent.status_code == 200
    assert idempotent.get_json() == {"contract_version": "2.0.0", "deleted_count": 0}
