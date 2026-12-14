from functools import lru_cache
from pathlib import Path
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"
BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
DEFAULT_INSECURE_JWT_SECRET = "dev-insecure-placeholder-override-in-env-at-least-32-chars"


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_ENV_FILE), str(BACKEND_ENV_FILE)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "QT ERP"
    APP_ENV: str = "development"
    APP_VERSION: str = "0.1.0"
    API_V1_PREFIX: str = "/api/v1"

    BACKEND_HOST: str = "127.0.0.1"
    BACKEND_PORT: int = 8000
    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,tauri://localhost,http://tauri.localhost"
    )

    DATABASE_URL: str = Field(
        default="postgresql+pg8000://qt_erp_user:CHANGE_ME_STRONG_PASSWORD@127.0.0.1:5432/qt_erp"
    )

    JWT_SECRET_KEY: str = Field(default=DEFAULT_INSECURE_JWT_SECRET)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    LOGIN_RATE_LIMIT_MAX_ATTEMPTS_PER_ACCOUNT: int = 5
    LOGIN_RATE_LIMIT_MAX_ATTEMPTS_PER_IP: int = 15
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: int = 60

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        if self.APP_ENV.lower() != "development":
            if (
                self.JWT_SECRET_KEY == DEFAULT_INSECURE_JWT_SECRET
                or len(self.JWT_SECRET_KEY) < 32
            ):
                raise ValueError(
                    "JWT_SECRET_KEY must be overridden with a strong >=32-char secret outside development."
                )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
