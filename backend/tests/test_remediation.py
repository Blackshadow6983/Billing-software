from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy.exc import IntegrityError

from app.api.deps import get_current_user
from app.core.config import Settings
from app.core.rate_limit import login_rate_limiter
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.main import app
from app.models.audit_log import AuditLog
from app.models.role import Role
from app.models.session import UserSession
from app.models.user import User
from tests.conftest import make_fake_user


def test_non_dev_rejects_placeholder_jwt_secret() -> None:
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(_env_file=None, APP_ENV="production")


def test_create_user_rejects_invalid_email_format(client) -> None:
    admin = make_fake_user(permissions=["users:write"])
    app.dependency_overrides[get_current_user] = lambda: admin

    res = client.post(
        "/api/v1/users",
        json={
            "username": "clerk2",
            "full_name": "Clerk Two",
            "email": "not-an-email",
            "password": "Password123!",
            "role_name": "billing_clerk",
        },
    )
    assert res.status_code == 422


def test_create_user_rejects_duplicate_username_and_email(client) -> None:
    admin = make_fake_user(permissions=["users:write"])
    app.dependency_overrides[get_current_user] = lambda: admin

    class _FakeDb:
        def __init__(self, *, existing_username: bool, existing_email: bool) -> None:
            self.existing_username = existing_username
            self.existing_email = existing_email
            self.call_count = 0

        def scalar(self, _stmt):
            self.call_count += 1
            if self.call_count == 1:
                return SimpleNamespace(id=99) if self.existing_username else None
            if self.call_count == 2:
                return SimpleNamespace(id=100) if self.existing_email else None
            return Role(id=1, name="billing_clerk", permissions=["dashboard:read"])

    app.dependency_overrides[get_db] = lambda: _FakeDb(
        existing_username=True, existing_email=False
    )
    res_user = client.post(
        "/api/v1/users",
        json={
            "username": "existing_user",
            "full_name": "Test User",
            "email": "unique@example.com",
            "password": "Password123!",
            "role_name": "billing_clerk",
        },
    )
    assert res_user.status_code == 409
    assert "Username" in res_user.json()["detail"]

    app.dependency_overrides[get_db] = lambda: _FakeDb(
        existing_username=False, existing_email=True
    )
    res_email = client.post(
        "/api/v1/users",
        json={
            "username": "new_user",
            "full_name": "Test User",
            "email": "duplicate@example.com",
            "password": "Password123!",
            "role_name": "billing_clerk",
        },
    )
    assert res_email.status_code == 409
    assert "Email" in res_email.json()["detail"]


def test_create_user_rolls_back_on_integrity_error(client) -> None:
    admin = make_fake_user(permissions=["users:write"])
    app.dependency_overrides[get_current_user] = lambda: admin

    class _IntegrityFailDb:
        def __init__(self) -> None:
            self.calls = 0
            self.rolled_back = False

        def scalar(self, _stmt):
            self.calls += 1
            if self.calls <= 2:
                return None
            return Role(id=1, name="billing_clerk", permissions=["dashboard:read"])

        def add(self, _obj) -> None:
            pass

        def commit(self) -> None:
            raise IntegrityError("INSERT", {}, Exception("raw pg secret detail"))

        def rollback(self) -> None:
            self.rolled_back = True

    fake_db = _IntegrityFailDb()
    app.dependency_overrides[get_db] = lambda: fake_db

    res = client.post(
        "/api/v1/users",
        json={
            "username": "race_user",
            "full_name": "Race User",
            "email": "race@example.com",
            "password": "Password123!",
            "role_name": "billing_clerk",
        },
    )
    assert res.status_code == 409
    assert fake_db.rolled_back is True
    assert "raw pg secret detail" not in res.json()["detail"]


def test_login_rate_limiting_blocks_after_max_failures(client) -> None:
    login_rate_limiter.reset(username="brute_user", ip_address="testclient")

    class _NoUserDb:
        def scalar(self, _stmt):
            return None

        def add(self, _obj) -> None:
            pass

        def commit(self) -> None:
            pass

        def refresh(self, _obj) -> None:
            pass

    app.dependency_overrides[get_db] = lambda: _NoUserDb()

    for _ in range(5):
        r = client.post(
            "/api/v1/auth/login",
            json={"username": "brute_user", "password": "wrong"},
        )
        assert r.status_code == 401

    blocked = client.post(
        "/api/v1/auth/login",
        json={"username": "brute_user", "password": "wrong"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
    login_rate_limiter.reset(username="brute_user", ip_address="testclient")


def test_session_revocation_on_logout_and_oauth2_token_flow(client) -> None:
    login_rate_limiter.reset(username="alice", ip_address="testclient")
    role = Role(id=1, name="admin", permissions=["dashboard:read", "users:read"])
    user = User(
        id=1,
        username="alice",
        full_name="Alice",
        email="alice@example.com",
        password_hash=hash_password("StrongPass#2026"),
        is_active=True,
        preferred_language="en",
        role_id=1,
        role=role,
    )
    sessions: dict[str, UserSession] = {}

    class _SessionDb:
        def scalar(self, stmt):
            sql = str(stmt)
            if "FROM users" in sql:
                return user
            if "FROM user_sessions" in sql:
                # Return the single active session for this test
                return next(iter(sessions.values()), None)
            return None

        def add(self, obj) -> None:
            if isinstance(obj, UserSession):
                sessions[obj.jti] = obj
            elif isinstance(obj, AuditLog):
                pass

        def commit(self) -> None:
            pass

        def refresh(self, _obj) -> None:
            pass

    app.dependency_overrides[get_db] = lambda: _SessionDb()

    # OAuth2 form-encoded /token endpoint works for Swagger UI
    token_res = client.post(
        "/api/v1/auth/token",
        data={"username": "alice", "password": "StrongPass#2026"},
    )
    assert token_res.status_code == 200
    token = token_res.json()["access_token"]
    assert len(sessions) == 1

    # Active session succeeds
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200

    # Logout revokes session
    logout_res = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout_res.status_code == 204
    assert next(iter(sessions.values())).revoked_at is not None

    # Revoked token is rejected with 401
    revoked_me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert revoked_me.status_code == 401


def test_expired_session_record_rejected_even_if_jwt_valid(client) -> None:
    token = create_access_token(
        subject="alice",
        role="admin",
        expires_delta=timedelta(minutes=5),
        jti="expired-session-jti",
    )
    expired_session = UserSession(
        jti="expired-session-jti",
        user_id=1,
        expires_at=datetime.now(timezone.utc) - timedelta(minutes=1),
        revoked_at=None,
    )

    class _ExpiredSessionDb:
        def scalar(self, _stmt):
            return expired_session

    app.dependency_overrides[get_db] = lambda: _ExpiredSessionDb()
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


def test_register_creates_viewer_user_and_session(client) -> None:
    viewer_role = Role(id=5, name="viewer", permissions=["dashboard:read"])
    added_objects: list[object] = []

    class _RegisterDb:
        def scalar(self, stmt):
            sql = str(stmt)
            if "FROM roles" in sql:
                return viewer_role
            return None

        def add(self, obj) -> None:
            if isinstance(obj, User):
                obj.id = 42
            added_objects.append(obj)

        def flush(self) -> None:
            pass

        def commit(self) -> None:
            pass

        def refresh(self, _obj) -> None:
            pass

    app.dependency_overrides[get_db] = lambda: _RegisterDb()
    res = client.post(
        "/api/v1/auth/register",
        json={
            "username": "new_clerk",
            "full_name": "New Operator",
            "email": "operator@qualitytraders.in",
            "password": "StrongPassword#2026",
            "preferred_language": "mr",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["username"] == "new_clerk"
    assert body["user"]["role"] == "viewer"
    assert body["user"]["preferred_language"] == "mr"
    assert "access_token" in body
    assert any(isinstance(o, UserSession) for o in added_objects)


def test_register_rejects_duplicate_username(client) -> None:
    class _DupDb:
        def scalar(self, _stmt):
            return SimpleNamespace(id=1)

    app.dependency_overrides[get_db] = lambda: _DupDb()
    res = client.post(
        "/api/v1/auth/register",
        json={
            "username": "admin",
            "full_name": "Duplicate",
            "password": "StrongPassword#2026",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 409
