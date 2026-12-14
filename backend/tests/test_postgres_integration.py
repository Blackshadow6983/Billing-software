"""Real PostgreSQL integration tests.

These tests are skipped unless QT_TEST_DATABASE_URL is set to a live PostgreSQL
database (e.g. postgresql+pg8000://qt_erp_user:password@127.0.0.1:5432/qt_erp_test).
"""
import os

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

from app.core.permissions import DEFAULT_ROLES
from app.core.security import hash_password, verify_password
from app.db.base import Base
from app.models.audit_log import AuditLog
from app.models.role import Role
from app.models.user import User

TEST_DATABASE_URL = os.getenv("QT_TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(
    not TEST_DATABASE_URL,
    reason="QT_TEST_DATABASE_URL not set; real PostgreSQL server required.",
)


@pytest.fixture(scope="module")
def pg_session_factory():
    assert TEST_DATABASE_URL is not None
    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    try:
        yield engine, Session
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_postgres_schema_constraints_and_auth_roundtrip(pg_session_factory) -> None:
    engine, Session = pg_session_factory
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    assert {"roles", "users", "audit_logs"}.issubset(tables)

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

    with Session() as db:
        loaded = db.query(User).filter(User.username == "pg_admin").one()
        assert verify_password("StrongPass#2026", loaded.password_hash) is True
        assert loaded.role.name == "admin"
