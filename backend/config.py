import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _get_database_uri() -> str:
    uri = os.environ.get("DATABASE_URL", "").strip()
    if not uri:
        return f"sqlite:///{os.path.join(BASE_DIR, 'hospital_v2.db')}"
    if uri.startswith("postgres://"):
        uri = uri.replace("postgres://", "postgresql://", 1)
    if uri.startswith("sqlite:///") and not uri.startswith("sqlite:////"):
        rel_path = uri.replace("sqlite:///", "", 1)
        if not os.path.isabs(rel_path):
            return f"sqlite:///{os.path.join(BASE_DIR, rel_path)}"
    return uri


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY") or os.urandom(32).hex()
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY") or os.urandom(32).hex()
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        minutes=int(os.environ.get("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", "480"))
    )
    SQLALCHEMY_DATABASE_URI = _get_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    DEFAULT_CONSULTATION_MINUTES = int(
        os.environ.get("DEFAULT_CONSULTATION_MINUTES", "15")
    )

    LLM_API_KEY = os.environ.get("LLM_API_KEY", "").strip()
    LLM_API_BASE_URL = os.environ.get(
        "LLM_API_BASE_URL", "https://api.openai.com/v1"
    ).strip()
    LLM_MODEL = os.environ.get("LLM_MODEL", "gpt-4o-mini").strip()
