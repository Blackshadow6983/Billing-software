from datetime import timedelta

from app.api.deps import get_current_user
from app.core.security import create_access_token
from app.db.session import get_db
from app.main import app
from tests.conftest import make_fake_user


def test_me_requires_authentication(client) -> None:
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401


def test_me_rejects_malformed_bearer_token(client) -> None:
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
    )
    assert res.status_code == 401


def test_me_rejects_expired_bearer_token(client) -> None:
    expired = create_access_token(
        subject="admin",
        role="admin",
        expires_delta=timedelta(seconds=-10),
    )
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired}"},
    )
    assert res.status_code == 401


def test_me_returns_authenticated_user(client) -> None:
    user = make_fake_user(
        username="clerk1",
        role_name="billing_clerk",
        permissions=["dashboard:read"],
    )
    app.dependency_overrides[get_current_user] = lambda: user

    res = client.get("/api/v1/auth/me")
    assert res.status_code == 200
    body = res.json()
    assert body["username"] == "clerk1"
    assert body["role"] == "billing_clerk"
    assert body["permissions"] == ["dashboard:read"]


def test_users_endpoint_requires_authentication(client) -> None:
    assert client.get("/api/v1/users").status_code == 401
    assert client.post("/api/v1/users", json={}).status_code == 401
    assert client.get("/api/v1/users/roles").status_code == 401


def test_users_endpoint_enforces_rbac_permission(client) -> None:
    clerk = make_fake_user(
        username="clerk1",
        role_name="billing_clerk",
        permissions=["dashboard:read"],
    )
    app.dependency_overrides[get_current_user] = lambda: clerk

    res = client.get("/api/v1/users")
    assert res.status_code == 403
    assert "users:read" in res.json()["detail"]

    res_roles = client.get("/api/v1/users/roles")
    assert res_roles.status_code == 403
    assert "roles:read" in res_roles.json()["detail"]


def test_create_user_enforces_write_permission(client) -> None:
    manager = make_fake_user(
        username="mgr1",
        role_name="manager",
        permissions=["dashboard:read", "users:read"],
    )
    app.dependency_overrides[get_current_user] = lambda: manager

    res = client.post(
        "/api/v1/users",
        json={
            "username": "newuser",
            "full_name": "New User",
            "password": "Password123!",
            "role_name": "viewer",
        },
    )
    assert res.status_code == 403
    assert "users:write" in res.json()["detail"]


def test_users_endpoint_allows_admin_permission(client) -> None:
    admin = make_fake_user(
        username="admin",
        role_name="admin",
        permissions=["dashboard:read", "users:read", "users:write"],
    )

    class _UserScalars:
        def all(self):
            return [admin]

    class _FakeDb:
        def scalars(self, _stmt):
            return _UserScalars()

    app.dependency_overrides[get_current_user] = lambda: admin
    app.dependency_overrides[get_db] = lambda: _FakeDb()

    res = client.get("/api/v1/users")
    assert res.status_code == 200
    body = res.json()
    assert len(body) == 1
    assert body[0]["username"] == "admin"
