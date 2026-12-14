from collections.abc import Generator
import ssl
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


def build_engine_args(database_url: str) -> tuple[str, dict]:
    """Normalize SSL query params for pg8000 while keeping psycopg/local URLs clean."""
    parsed = urlparse(database_url)
    query = parse_qs(parsed.query)
    connect_args: dict = {}

    ssl_modes = query.pop("sslmode", [])
    is_remote = parsed.hostname not in (None, "127.0.0.1", "localhost")
    if "pg8000" in parsed.scheme and (ssl_modes or is_remote):
        mode = ssl_modes[0] if ssl_modes else "require"
        if mode != "disable":
            ctx = ssl.create_default_context()
            if mode == "require":
                ctx.check_hostname = False
                ctx.verify_mode = ssl.CERT_NONE
            connect_args["ssl_context"] = ctx

    clean_query = urlencode(query, doseq=True)
    clean_url = urlunparse(parsed._replace(query=clean_query))
    return clean_url, connect_args


settings = get_settings()
_engine_url, _connect_args = build_engine_args(settings.DATABASE_URL)

engine = create_engine(
    _engine_url,
    connect_args=_connect_args,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_health(db: Session) -> tuple[bool, str]:
    """Execute a live SELECT 1 against PostgreSQL and return (ok, detail)."""
    try:
        db.execute(text("SELECT 1"))
        return True, "connected"
    except SQLAlchemyError as exc:
        return False, f"unavailable: {exc.__class__.__name__}"
