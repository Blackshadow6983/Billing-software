from collections.abc import Generator
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def make_fake_user(
    *,
    user_id: int = 1,
    username: str = "admin",
    role_name: str = "admin",
    permissions: list[str] | None = None,
    is_active: bool = True,
    preferred_language: str = "en",
) -> SimpleNamespace:
    return SimpleNamespace(
        id=user_id,
        username=username,
        full_name="Test User",
        email=f"{username}@example.com",
        is_active=is_active,
        preferred_language=preferred_language,
        role=SimpleNamespace(
            id=1,
            name=role_name,
            permissions=permissions if permissions is not None else ["dashboard:read"],
        ),
        created_at=datetime.now(timezone.utc),
    )
