from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    project_name: str = "Contract Flow"
    api_v1_prefix: str = "/api/v1"
    debug: bool = True

    # Database
    database_url: str = "postgresql+psycopg2://postgres:postgres@db:5432/contract_flow"

    # Auth
    secret_key: str = "CHANGE_ME_IN_PRODUCTION"
    access_token_expire_minutes: int = 60 * 24  # 1 day
    algorithm: str = "HS256"

    # Encryption (for client data) — Fernet key (base64, 32 bytes)
    encryption_key: str = "5PdQ36R_heVD_YdHvTrsGHZGkfwAjU_AcX-_7bpNuIw="

    # Storage (local disk; S3 later)
    storage_dir: str = "/data/storage"

    # Mock OTP — in dev mode the code is printed to the log/response
    otp_mock: bool = True

    # Frontend (for generating links)
    frontend_base_url: str = "http://localhost:3000"

    # QR verification page (URL inside the QR). In prod: verify.contractapp.uz
    verify_base_url: str = "http://localhost:3000/verify"

    # Telegram bot (BotFather). Empty -> bot disabled.
    telegram_bot_token: str = ""
    telegram_bot_username: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
