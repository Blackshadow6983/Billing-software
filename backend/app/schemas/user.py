from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class RoleSummary(BaseModel):
    id: int
    name: str
    description: str | None
    permissions: list[str]


class UserCreateRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_.-]+$")
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr | None = None
    password: str = Field(min_length=8, max_length=128)
    role_name: str = Field(min_length=2, max_length=50)
    preferred_language: Literal["en", "mr"] = "en"


class UserSummary(BaseModel):
    id: int
    username: str
    full_name: str
    email: str | None
    is_active: bool
    preferred_language: str
    role: str
    created_at: datetime
