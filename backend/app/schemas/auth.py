from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_.-]+$")
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr | None = None
    password: str = Field(min_length=8, max_length=128)
    preferred_language: Literal["en", "mr"] = "en"


class UserMeResponse(BaseModel):
    id: int
    username: str
    full_name: str
    email: str | None
    is_active: bool
    preferred_language: str
    role: str
    permissions: list[str]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserMeResponse


class LanguagePreferenceRequest(BaseModel):
    preferred_language: Literal["en", "mr"]
