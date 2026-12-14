"""Database seed CLI for initial roles and administrator account."""
import getpass
import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import DEFAULT_ROLES
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.role import Role
from app.models.user import User


def seed_roles(db: Session) -> dict[str, Role]:
    roles_by_name: dict[str, Role] = {}
    for role_name, meta in DEFAULT_ROLES.items():
        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            role = Role(
                name=role_name,
                description=str(meta["description"]),
                permissions=list(meta["permissions"]),  # type: ignore[arg-type]
            )
            db.add(role)
            db.flush()
        roles_by_name[role_name] = role
    db.commit()
    return roles_by_name


def seed_admin_user(db: Session, admin_role: Role, password: str) -> User:
    username = os.getenv("QT_ADMIN_USERNAME", "admin")
    existing = db.scalar(select(User).where(User.username == username))
    if existing is not None:
        return existing

    user = User(
        username=username,
        full_name=os.getenv("QT_ADMIN_FULL_NAME", "System Administrator"),
        email=os.getenv("QT_ADMIN_EMAIL"),
        password_hash=hash_password(password),
        is_active=True,
        preferred_language="en",
        role_id=admin_role.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def main() -> None:
    password = os.getenv("QT_ADMIN_PASSWORD")
    if not password:
        password = getpass.getpass("Enter initial admin password (min 8 chars): ")
    if len(password) < 8:
        raise SystemExit("Admin password must be at least 8 characters.")

    with SessionLocal() as db:
        roles = seed_roles(db)
        admin = seed_admin_user(db, roles["admin"], password)
        print(f"Seeded roles ({len(roles)}) and admin user '{admin.username}'.")


if __name__ == "__main__":
    main()
