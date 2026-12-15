from datetime import datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, oauth2_scheme
from app.core.config import get_settings
from app.core.permissions import DEFAULT_ROLES
from app.core.rate_limit import login_rate_limiter
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.role import Role
from app.models.session import UserSession
from app.models.user import User
from app.schemas.auth import (
    LanguagePreferenceRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserMeResponse,
)
from app.services.audit import record_audit_event

router = APIRouter(prefix="/auth", tags=["auth"])


def _to_user_me(user: User) -> UserMeResponse:
    return UserMeResponse(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        email=user.email,
        is_active=user.is_active,
        preferred_language=user.preferred_language,
        role=user.role.name if user.role else "viewer",
        permissions=list(user.role.permissions) if user.role else [],
    )


def _authenticate_and_create_session(
    *,
    username: str,
    password: str,
    request: Request,
    db: Session,
) -> TokenResponse:
    client_ip = request.client.host if request.client else None
    blocked, retry_after = login_rate_limiter.is_blocked(
        username=username,
        ip_address=client_ip,
    )
    if blocked:
        record_audit_event(
            db,
            action="auth.login.rate_limited",
            username_snapshot=username,
            resource_type="auth",
            details={"retry_after": retry_after},
            ip_address=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    user = db.scalar(select(User).where(User.username == username))

    if user is None or not verify_password(password, user.password_hash):
        login_rate_limiter.record_failure(username=username, ip_address=client_ip)
        record_audit_event(
            db,
            action="auth.login.failure",
            username_snapshot=username,
            resource_type="auth",
            details={"reason": "invalid_credentials"},
            ip_address=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    if not user.is_active:
        record_audit_event(
            db,
            action="auth.login.failure",
            user_id=user.id,
            username_snapshot=user.username,
            resource_type="auth",
            details={"reason": "inactive_account"},
            ip_address=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    login_rate_limiter.reset(username=username, ip_address=client_ip)
    settings = get_settings()
    role_name = user.role.name if user.role else "viewer"
    jti = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    access_token = create_access_token(
        subject=user.username,
        role=role_name,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        jti=jti,
    )

    db.add(
        UserSession(
            jti=jti,
            user_id=user.id,
            expires_at=expires_at,
        )
    )
    db.commit()

    record_audit_event(
        db,
        action="auth.login.success",
        user_id=user.id,
        username_snapshot=user.username,
        resource_type="auth",
        details={"jti": jti},
        ip_address=client_ip,
    )

    return TokenResponse(
        access_token=access_token,
        user=_to_user_me(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    return _authenticate_and_create_session(
        username=payload.username,
        password=payload.password,
        request=request,
        db=db,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Create a new operator account with the default lowest-privilege 'viewer' role."""
    client_ip = request.client.host if request.client else None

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

    viewer_role = db.scalar(select(Role).where(Role.name == "viewer"))
    if viewer_role is None:
        viewer_meta = DEFAULT_ROLES["viewer"]
        viewer_role = Role(
            name="viewer",
            description=str(viewer_meta["description"]),
            permissions=list(viewer_meta["permissions"]),  # type: ignore[arg-type]
        )
        db.add(viewer_role)
        db.flush()

    user = User(
        username=payload.username,
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        is_active=True,
        preferred_language=payload.preferred_language,
        role_id=viewer_role.id,
        role=viewer_role,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this username or email already exists",
        ) from exc

    settings = get_settings()
    jti = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    access_token = create_access_token(
        subject=user.username,
        role=viewer_role.name,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        jti=jti,
    )
    db.add(
        UserSession(
            jti=jti,
            user_id=user.id,
            expires_at=expires_at,
        )
    )
    db.commit()
    db.refresh(user)

    record_audit_event(
        db,
        action="auth.register",
        user_id=user.id,
        username_snapshot=user.username,
        resource_type="user",
        resource_id=str(user.id),
        details={"role": viewer_role.name, "jti": jti},
        ip_address=client_ip,
    )

    return TokenResponse(
        access_token=access_token,
        user=_to_user_me(user),
    )


@router.post("/token", response_model=TokenResponse)
def login_oauth2_form(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
) -> TokenResponse:
    """OAuth2 password-flow compatible endpoint for OpenAPI/Swagger UI."""
    return _authenticate_and_create_session(
        username=form_data.username,
        password=form_data.password,
        request=request,
        db=db,
    )


@router.get("/me", response_model=UserMeResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserMeResponse:
    return _to_user_me(current_user)


@router.patch("/me/language", response_model=UserMeResponse)
def update_my_language(
    payload: LanguagePreferenceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserMeResponse:
    current_user.preferred_language = payload.preferred_language
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    record_audit_event(
        db,
        action="user.language.update",
        user_id=current_user.id,
        username_snapshot=current_user.username,
        resource_type="user",
        resource_id=str(current_user.id),
        details={"preferred_language": payload.preferred_language},
    )
    return _to_user_me(current_user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    payload = decode_access_token(token)
    jti = payload.get("jti")
    if isinstance(jti, str):
        session = db.scalar(select(UserSession).where(UserSession.jti == jti))
        if session is not None and session.revoked_at is None:
            session.revoked_at = datetime.now(timezone.utc)
            db.add(session)
            db.commit()

    client_ip = request.client.host if request.client else None
    record_audit_event(
        db,
        action="auth.logout",
        user_id=current_user.id,
        username_snapshot=current_user.username,
        resource_type="auth",
        details={"jti": jti},
        ip_address=client_ip,
    )
