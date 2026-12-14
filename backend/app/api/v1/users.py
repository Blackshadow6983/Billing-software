from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import require_permissions
from app.core.security import hash_password
from app.db.session import get_db
from app.models.role import Role
from app.models.user import User
from app.schemas.user import RoleSummary, UserCreateRequest, UserSummary
from app.services.audit import record_audit_event

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserSummary])
def list_users(
    _: User = Depends(require_permissions("users:read")),
    db: Session = Depends(get_db),
) -> list[UserSummary]:
    users = db.scalars(select(User).order_by(User.id)).all()
    return [
        UserSummary(
            id=u.id,
            username=u.username,
            full_name=u.full_name,
            email=u.email,
            is_active=u.is_active,
            preferred_language=u.preferred_language,
            role=u.role.name if u.role else "viewer",
            created_at=u.created_at,
        )
        for u in users
    ]


@router.post("", response_model=UserSummary, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateRequest,
    current_user: User = Depends(require_permissions("users:write")),
    db: Session = Depends(get_db),
) -> UserSummary:
    if db.scalar(select(User).where(User.username == payload.username)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists",
        )

    normalized_email = str(payload.email).lower() if payload.email else None
    if normalized_email is not None:
        if db.scalar(select(User).where(User.email == normalized_email)) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already exists",
            )

    role = db.scalar(select(Role).where(Role.name == payload.role_name))
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown role '{payload.role_name}'",
        )

    user = User(
        username=payload.username,
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        is_active=True,
        preferred_language=payload.preferred_language,
        role_id=role.id,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this username or email already exists",
        ) from exc

    db.refresh(user)

    record_audit_event(
        db,
        action="user.create",
        user_id=current_user.id,
        username_snapshot=current_user.username,
        resource_type="user",
        resource_id=str(user.id),
        details={"created_username": user.username, "role": role.name},
    )

    return UserSummary(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        email=user.email,
        is_active=user.is_active,
        preferred_language=user.preferred_language,
        role=role.name,
        created_at=user.created_at,
    )


@router.get("/roles", response_model=list[RoleSummary])
def list_roles(
    _: User = Depends(require_permissions("roles:read")),
    db: Session = Depends(get_db),
) -> list[RoleSummary]:
    roles = db.scalars(select(Role).order_by(Role.id)).all()
    return [
        RoleSummary(
            id=r.id,
            name=r.name,
            description=r.description,
            permissions=list(r.permissions),
        )
        for r in roles
    ]
