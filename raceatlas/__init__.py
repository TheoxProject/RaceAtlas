"""Flask application factory, HTTP API routes, security headers, and DB CLI commands."""

from pathlib import Path
from uuid import uuid4

import click
from alembic import command
from alembic.config import Config
from flask import Flask, g, jsonify, request, send_from_directory
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from werkzeug.exceptions import HTTPException

from raceatlas.auth import AuthError, NeonAuthVerifier, check_same_origin
from raceatlas.catalog import (
    CatalogError,
    get_catalog_options,
    get_race,
    list_races,
    parse_query,
)
from raceatlas.config import (
    database_url,
    environment,
    neon_auth_base_url,
    neon_auth_jwks_url,
)
from raceatlas.db import create_db_engine, readonly_session, write_session
from raceatlas.season import (
    SeasonError,
    delete_all_saved_races,
    delete_saved_race,
    list_saved_races,
    upsert_saved_race,
)
from raceatlas.seed import seed_demo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"


def create_app(config: dict | None = None) -> Flask:
    """Create and configure the RaceAtlas V2 Flask application."""
    app = Flask(__name__, static_folder=None)
    env = environment()
    auth_base_url = neon_auth_base_url(env)
    app.config.update(
        ENVIRONMENT=env,
        DATABASE_URL=database_url(),
        FRONTEND_DIST=DIST,
        NEON_AUTH_BASE_URL=auth_base_url,
        NEON_AUTH_JWKS_URL=neon_auth_jwks_url(auth_base_url, env),
        AUTH_TEST_JWKS=None,
    )
    if config:
        app.config.update(config)

    engine = create_db_engine(app.config["DATABASE_URL"])
    app.extensions["database"] = engine
    auth_verifier = NeonAuthVerifier(
        base_url=app.config.get("NEON_AUTH_BASE_URL"),
        jwks_url=app.config.get("NEON_AUTH_JWKS_URL"),
        static_jwks=app.config.get("AUTH_TEST_JWKS"),
    )
    app.extensions["auth"] = auth_verifier

    @app.before_request
    def request_context():
        g.request_id = str(uuid4())

    @app.after_request
    def response_headers(response):
        response.headers["X-Request-ID"] = g.request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        if response.mimetype == "text/html":
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["Content-Security-Policy"] = "frame-ancestors 'none'"
            response.headers["Referrer-Policy"] = "no-referrer"
        if response.is_json:
            response.headers["Cache-Control"] = "no-store"
        return response

    def error(code: str, message: str, status: int, fields: list[str] | None = None):
        return (
            jsonify(
                code=code,
                message=message,
                fields=fields or [],
                request_id=g.request_id,
            ),
            status,
        )

    @app.errorhandler(SQLAlchemyError)
    def database_failure(_error):
        # Never expose SQL statements, connection URLs, or exception strings.
        app.logger.error("Database unavailable; request_id=%s", g.request_id)
        return error("unavailable", "Service temporairement indisponible.", 503)

    @app.errorhandler(CatalogError)
    def catalog_failure(exc: CatalogError):
        message = {
            "invalid_filter": "Paramètres de sélection invalides.",
            "unavailable": "Service temporairement indisponible.",
        }.get(exc.code, "Paramètres de sélection invalides.")
        return error(exc.code, message, exc.status, exc.fields)

    @app.errorhandler(AuthError)
    def auth_failure(exc: AuthError):
        return error(exc.code, exc.message, exc.status)

    @app.errorhandler(SeasonError)
    def season_failure(exc: SeasonError):
        message = {
            "invalid_season_input": "Données de suivi invalides.",
            "not_found": "Course introuvable.",
        }.get(exc.code, "Requête invalide.")
        return error(exc.code, message, exc.status, exc.fields)

    @app.errorhandler(HTTPException)
    def http_failure(exc: HTTPException):
        if exc.code == 404:
            return error("not_found", "Ressource introuvable.", 404)
        return error("unavailable", "Requête non disponible.", exc.code or 500)

    @app.get("/api/health/live")
    def live():
        return jsonify(status="ok")

    @app.get("/api/health/ready")
    def ready():
        with engine.connect() as connection:
            connection.execute(text("SELECT 1 FROM race LIMIT 1"))
        return jsonify(status="ready")

    @app.get("/api/v1/catalog/options")
    def catalog_options():
        with readonly_session(engine) as session:
            return jsonify(get_catalog_options(session))

    @app.get("/api/v1/races")
    def races():
        query = parse_query(request.args)
        with readonly_session(engine) as session:
            return jsonify(list_races(session, query))

    @app.get("/api/v1/races/<race_id>")
    def race_detail(race_id: str):
        with readonly_session(engine) as session:
            document = get_race(session, race_id)
            if document is None:
                return error("not_found", "Course introuvable.", 404)
            return jsonify(document)

    @app.get("/api/v1/auth/config")
    def auth_config():
        return jsonify(auth_verifier.public_config())

    @app.get("/api/v1/me/season")
    def me_season():
        # Verify JWKS outside any database transaction to avoid network I/O under DB locks.
        user_id = auth_verifier.authenticate_request(request)
        with readonly_session(engine) as session:
            return jsonify(list_saved_races(session, user_id))

    @app.delete("/api/v1/me/season")
    def me_season_clear():
        check_same_origin(request)
        user_id = auth_verifier.authenticate_request(request)
        with write_session(engine) as session:
            return jsonify(delete_all_saved_races(session, user_id))

    @app.put("/api/v1/me/season/<race_id>")
    def me_season_save(race_id: str):
        check_same_origin(request)
        user_id = auth_verifier.authenticate_request(request)
        raw_body = request.get_data(as_text=True)
        if raw_body.strip():
            payload = request.get_json(silent=True)
            if payload is None:
                raise SeasonError("invalid_season_input", 400, ["body"])
        else:
            payload = None
        with write_session(engine) as session:
            item, created = upsert_saved_race(session, user_id, race_id, payload)
        return jsonify(item), 201 if created else 200

    @app.delete("/api/v1/me/season/<race_id>")
    def me_season_delete(race_id: str):
        check_same_origin(request)
        user_id = auth_verifier.authenticate_request(request)
        with write_session(engine) as session:
            return jsonify(delete_saved_race(session, user_id, race_id))

    @app.get("/")
    def index():
        directory = Path(app.config["FRONTEND_DIST"])
        if not (directory / "index.html").is_file():
            return error(
                "unavailable",
                "Interface non compilée. Exécutez le build frontend.",
                503,
            )
        response = send_from_directory(directory, "index.html")
        response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/assets/<path:filename>")
    def assets(filename: str):
        return send_from_directory(Path(app.config["FRONTEND_DIST"]) / "assets", filename)

    @app.cli.command("seed-demo")
    @click.option(
        "--allow-production", is_flag=True, help="Explicitly allow seeding in production."
    )
    def seed_command(allow_production: bool):
        """Idempotently populate realistic AURA demo race starts."""
        if app.config["ENVIRONMENT"] == "production" and not allow_production:
            raise click.ClickException(
                "Demo seeding is blocked in production without --allow-production."
            )
        with Session(engine) as session, session.begin():
            added = seed_demo(session)
        click.echo(f"Demo race starts added: {added}")

    @app.cli.command("reset-db")
    @click.option("--yes", is_flag=True, help="Confirm wiping all tables in the target database.")
    @click.option("--allow-production", is_flag=True, help="Explicitly allow reset in production.")
    def reset_db_command(yes: bool, allow_production: bool):
        """Drop schema objects, run Alembic upgrade head, and seed the demo dataset."""
        if not yes:
            raise click.ClickException("Pass --yes to confirm resetting the target database.")
        if app.config["ENVIRONMENT"] == "production" and not allow_production:
            raise click.ClickException(
                "Database reset is blocked in production without --allow-production."
            )
        with engine.begin() as connection:
            connection.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"))
        alembic_cfg = Config(str(ROOT / "alembic.ini"))
        alembic_cfg.set_main_option("sqlalchemy.url", app.config["DATABASE_URL"])
        command.upgrade(alembic_cfg, "head")
        with Session(engine) as session, session.begin():
            added = seed_demo(session)
        click.echo(f"Database reset complete; demo race starts added: {added}")

    return app
