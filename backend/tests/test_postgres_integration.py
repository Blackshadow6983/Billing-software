"""Real PostgreSQL integration tests.

These tests are skipped unless QT_TEST_DATABASE_URL is set to a live PostgreSQL
database. They run inside an isolated 'qt_erp_test' schema so production/dev
tables in 'public' are never modified.
"""
import os

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.core.permissions import DEFAULT_ROLES
from app.core.security import hash_password, verify_password
from app.db.base import Base
from app.db.session import build_engine_args
from app.models.audit_log import AuditLog
from app.models.role import Role
from app.models.session import UserSession
from app.models.user import User

TEST_DATABASE_URL = os.getenv("QT_TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(
    not TEST_DATABASE_URL,
    reason="QT_TEST_DATABASE_URL not set; real PostgreSQL server required.",
)

TEST_SCHEMA = "qt_erp_test"


@pytest.fixture(scope="module")
def pg_session_factory():
    assert TEST_DATABASE_URL is not None
    clean_url, connect_args = build_engine_args(TEST_DATABASE_URL)
    engine = create_engine(clean_url, connect_args=connect_args, pool_pre_ping=True)

    with engine.begin() as conn:
        conn.execute(text(f"DROP SCHEMA IF EXISTS {TEST_SCHEMA} CASCADE"))
        conn.execute(text(f"CREATE SCHEMA {TEST_SCHEMA}"))

    schema_engine = engine.execution_options(schema_translate_map={None: TEST_SCHEMA})
    Base.metadata.create_all(bind=schema_engine)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=schema_engine)

    try:
        yield schema_engine, Session
    finally:
        with engine.begin() as conn:
            conn.execute(text(f"DROP SCHEMA IF EXISTS {TEST_SCHEMA} CASCADE"))
        engine.dispose()


def test_postgres_schema_constraints_and_auth_roundtrip(pg_session_factory) -> None:
    engine, Session = pg_session_factory
    inspector = inspect(engine)
    tables = set(inspector.get_table_names(schema=TEST_SCHEMA))
    assert {"roles", "users", "user_sessions", "audit_logs"}.issubset(tables)

    with Session() as db:
        assert db.execute(text("SELECT 1")).scalar_one() == 1

        role = Role(
            name="admin",
            description="Admin",
            permissions=list(DEFAULT_ROLES["admin"]["permissions"]),  # type: ignore[arg-type]
        )
        db.add(role)
        db.flush()

        user = User(
            username="pg_admin",
            full_name="PG Admin",
            email="pg_admin@example.com",
            password_hash=hash_password("StrongPass#2026"),
            is_active=True,
            preferred_language="mr",
            role_id=role.id,
        )
        db.add(user)
        db.flush()

        audit = AuditLog(
            user_id=user.id,
            username_snapshot=user.username,
            action="auth.login.success",
            resource_type="auth",
        )
        db.add(audit)
        db.commit()

        # Verify unique constraint & rollback behavior on duplicate username
        dup_user = User(
            username="pg_admin",
            full_name="Duplicate",
            email="other@example.com",
            password_hash=hash_password("StrongPass#2026"),
            is_active=True,
            preferred_language="en",
            role_id=role.id,
        )
        db.add(dup_user)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

    with Session() as db:
        loaded = db.query(User).filter(User.username == "pg_admin").one()
        assert verify_password("StrongPass#2026", loaded.password_hash) is True
        assert loaded.role.name == "admin"
