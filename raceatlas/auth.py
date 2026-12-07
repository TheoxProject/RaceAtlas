"""Neon Auth EdDSA JWT/JWKS verification and same-origin mutation guards."""

from urllib.parse import urlparse

import jwt
from flask import Request


class AuthError(Exception):
    """Authentication or authorization error mapped to a safe HTTP status code."""

    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def _allowed_issuers(base_url: str | None) -> set[str]:
    if not base_url:
        return set()
    clean = base_url.rstrip("/")
    parsed = urlparse(clean)
    origin = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else clean
    return {clean, origin}


class NeonAuthVerifier:
    """Stateless verifier validating Neon Auth EdDSA JWTs against remote or test JWKS."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        jwks_url: str | None = None,
        static_jwks: dict | None = None,
    ):
        self.base_url = base_url.rstrip("/") if base_url else None
        self.jwks_url = jwks_url or (
            f"{self.base_url}/.well-known/jwks.json" if self.base_url else None
        )
        self.allowed_issuers = _allowed_issuers(self.base_url)
        self._static_key_set = jwt.PyJWKSet.from_dict(static_jwks) if static_jwks else None
        self._jwk_client = (
            jwt.PyJWKClient(
                self.jwks_url,
                cache_jwk_set=True,
                lifespan=300,
                timeout=5,
            )
            if self.jwks_url and self._static_key_set is None
            else None
        )

    @property
    def enabled(self) -> bool:
        """Return True when Neon Auth config or test JWKS is active."""
        return bool(self.base_url or self._static_key_set is not None)

    def public_config(self) -> dict:
        """Return non-secret Neon Auth configuration safe to expose to the browser."""
        return {
            "contract_version": "2.0.0",
            "enabled": bool(self.base_url),
            "base_url": self.base_url,
            "providers": {
                "email_password": bool(self.base_url),
                "google": bool(self.base_url),
            },
        }

    def _signing_key(self, token: str):
        if self._static_key_set is not None:
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")
            if kid:
                return self._static_key_set[kid].key
            if len(self._static_key_set.keys) == 1:
                return self._static_key_set.keys[0].key
            raise jwt.InvalidTokenError("Missing key identifier")
        if self._jwk_client is None:
            raise AuthError(
                "auth_unconfigured",
                "L'authentification n'est pas configurée sur ce serveur.",
                503,
            )
        return self._jwk_client.get_signing_key_from_jwt(token).key

    def authenticate_request(self, req: Request) -> str:
        """Verify the Bearer EdDSA JWT on req and return the authenticated user_id (sub)."""
        if not self.enabled:
            raise AuthError(
                "auth_unconfigured",
                "L'authentification n'est pas configurée sur ce serveur.",
                503,
            )

        header = (req.headers.get("Authorization") or "").strip()
        if not header.startswith("Bearer "):
            raise AuthError("unauthorized", "Authentification requise.", 401)
        token = header[7:].strip()
        if not token:
            raise AuthError("unauthorized", "Authentification requise.", 401)

        try:
            key = self._signing_key(token)
            payload = jwt.decode(
                token,
                key,
                algorithms=["EdDSA"],
                options={"require": ["exp", "sub"], "verify_aud": False},
            )
        except jwt.PyJWKClientConnectionError as exc:
            raise AuthError(
                "unavailable",
                "Service d'authentification temporairement indisponible.",
                503,
            ) from exc
        except (jwt.PyJWTError, KeyError, IndexError, TypeError, ValueError) as exc:
            raise AuthError("unauthorized", "Session invalide ou expirée.", 401) from exc

        if self.allowed_issuers:
            issuer = str(payload.get("iss") or "").rstrip("/")
            if issuer not in self.allowed_issuers:
                raise AuthError("unauthorized", "Session invalide ou expirée.", 401)

        sub = payload.get("sub")
        if not isinstance(sub, str) or not sub or len(sub) > 128 or any(ord(c) < 32 for c in sub):
            raise AuthError("unauthorized", "Session invalide ou expirée.", 401)
        return sub


def check_same_origin(req: Request) -> None:
    """Enforce Sec-Fetch-Site and Origin same-origin checks on authenticated mutations."""
    sec_fetch_site = (req.headers.get("Sec-Fetch-Site") or "").strip().lower()
    if sec_fetch_site and sec_fetch_site not in {"same-origin", "none"}:
        raise AuthError("forbidden", "Origine de requête non autorisée.", 403)

    origin = (req.headers.get("Origin") or "").strip()
    if origin:
        parsed = urlparse(origin)
        origin_host = parsed.netloc.lower()
        req_host = req.host.lower()
        forwarded_proto = (req.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
        allowed_schemes = {req.scheme.lower()}
        if forwarded_proto in {"http", "https"}:
            allowed_schemes.add(forwarded_proto)
        if (
            not origin_host
            or origin_host != req_host
            or parsed.scheme.lower() not in allowed_schemes
        ):
            raise AuthError("forbidden", "Origine de requête non autorisée.", 403)
