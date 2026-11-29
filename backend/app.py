import os
import sys

# Ensure backend directory is on sys.path regardless of working directory
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from flask import Flask
from config import Config
from extensions import bcrypt, cors, db, jwt, migrate
import models  # noqa: F401 - register SQLAlchemy models for migrations
from routes import ALL_BLUEPRINTS
from seed import seed_database
from utils.response import error_response, success_response


def create_app(config_class=Config, auto_seed=True):
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    bcrypt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}}, supports_credentials=True)

    for bp in ALL_BLUEPRINTS:
        app.register_blueprint(bp)

    @app.get("/api/health")
    def health():
        return success_response({"status": "healthy", "service": "MediCare Smart Hospital API"})

    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return error_response("Session expired. Please sign in again.", 401)

    @jwt.invalid_token_loader
    def invalid_token_callback(_reason):
        return error_response("Invalid authentication token.", 401)

    @jwt.unauthorized_loader
    def missing_token_callback(_reason):
        return error_response("Authentication token is required.", 401)

    @app.errorhandler(404)
    def not_found(_e):
        return error_response("Requested resource not found.", 404)

    @app.errorhandler(500)
    def server_error(_e):
        return error_response("An internal server error occurred.", 500)

    @app.cli.command("seed")
    def seed_cli():
        """Seed the database with realistic demo data."""
        db.create_all()
        if seed_database():
            print("Database seeded successfully.")
        else:
            print("Database already contains data; skipping seed.")

    with app.app_context():
        if os.environ.get("SKIP_AUTO_DB_INIT") != "1":
            db.create_all()
            if auto_seed:
                seed_database()

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_ENV") == "development")
