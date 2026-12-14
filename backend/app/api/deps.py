from collections.abc import Callable
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.session import UserSession
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
        username = payload.get("sub")
        jti = payload.get("jti")
        if (
            not username
            or not isinstance(username, str)
            or not jti
            or not isinstance(jti, str)
        ):
            raise credentials_exception
    except ValueError as exc:
        raise credentials_exception from exc

    session = db.scalar(select(UserSession).where(UserSession.jti == jti))
    now = datetime.now(timezone.utc)
    if session is None or session.revoked_at is not None:
        raise credentials_exception
    expires_at = (
        session.expires_at.replace(tzinfo=timezone.utc)
        if session.expires_at.tzinfo is None
        else session.expires_at
    )
    if expires_at <= now:
        raise credentials_exception

    user = db.scalar(select(User).where(User.username == username))
    if user is None or not user.is_active:
        raise credentials_exception
    return user


def require_permissions(*required_permissions: str) -> Callable[[User], User]:
    """Dependency factory enforcing RBAC permissions on protected endpoints."""

    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        user_permissions = set(current_user.role.permissions if current_user.role else [])
        missing = [perm for perm in required_permissions if perm not in user_permissions]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permissions: {', '.join(missing)}",
            )
        return current_user

    return _dependency
