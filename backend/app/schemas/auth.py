from typing import Literal
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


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
