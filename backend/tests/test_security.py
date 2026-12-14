from datetime import timedelta

import pytest

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_argon2_password_hashing_and_verification() -> None:
    raw = "QualityTraders#2026"
    hashed = hash_password(raw)

    assert hashed != raw
    assert hashed.startswith("$argon2")
    assert verify_password(raw, hashed) is True
    assert verify_password("wrong-password", hashed) is False


def test_jwt_create_and_decode() -> None:
    token = create_access_token(subject="admin", role="admin")
    payload = decode_access_token(token)

    assert payload["sub"] == "admin"
    assert payload["role"] == "admin"
    assert "exp" in payload


def test_jwt_expired_token_rejected() -> None:
    expired = create_access_token(
        subject="admin",
        role="admin",
        expires_delta=timedelta(seconds=-5),
    )
    with pytest.raises(ValueError):
        decode_access_token(expired)
