import logging
import os
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

logger = logging.getLogger("caresync.db")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IS_SERVERLESS = bool(
    os.getenv("VERCEL") or os.getenv("VERCEL_ENV") or os.getenv("AWS_LAMBDA_FUNCTION_NAME")
)
DEFAULT_SQLITE_URL = (
    "sqlite:////tmp/caresync.db"
    if IS_SERVERLESS
    else f"sqlite:///{os.path.join(BASE_DIR, 'caresync.db')}"
)

RAW_DATABASE_URL = (
    os.getenv("DATABASE_URL")
    or os.getenv("POSTGRES_URL")
    or os.getenv("POSTGRES_PRISMA_URL")
    or os.getenv("POSTGRES_URL_NON_POOLING")
    or os.getenv("NEON_DATABASE_URL")
    or ""
).strip()

if not RAW_DATABASE_URL:
    if IS_SERVERLESS:
        logger.warning(
            "DATABASE_URL is not set on serverless environment; falling back to /tmp/caresync.db. "
            "Configure a PostgreSQL DATABASE_URL in Vercel settings for cross-container persistence."
        )
    RAW_DATABASE_URL = DEFAULT_SQLITE_URL


def _normalize_db_url(raw: str) -> str:
    url = raw.replace("postgres://", "postgresql://", 1) if raw.startswith("postgres://") else raw
    if url.startswith("postgresql"):
        parsed = urlparse(url)
        # Strip Prisma/Supabase pooler params rejected by psycopg2
        blocked_params = {"pgbouncer", "connection_limit", "pool_timeout", "schema", "supa"}
        filtered_qs = [(k, v) for k, v in parse_qsl(parsed.query) if k.lower() not in blocked_params]
        return urlunparse(parsed._replace(query=urlencode(filtered_qs)))
    return url


DATABASE_URL = _normalize_db_url(RAW_DATABASE_URL)
is_sqlite = DATABASE_URL.startswith("sqlite")

connect_args = {"check_same_thread": False, "timeout": 30} if is_sqlite else {}
engine_kwargs = {"connect_args": connect_args, "pool_pre_ping": True}
if not is_sqlite:
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(DATABASE_URL, **engine_kwargs)

if is_sqlite:
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA synchronous=NORMAL;")
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Yield a SQLAlchemy database session for FastAPI dependencies."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
