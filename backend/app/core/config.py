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
    access_token_expire_minutes: int = 60 * 24  # 1 kun
    algorithm: str = "HS256"

    # Encryption (mijoz ma'lumotlari uchun) — Fernet key (base64, 32 byte)
    encryption_key: str = "5PdQ36R_heVD_YdHvTrsGHZGkfwAjU_AcX-_7bpNuIw="

    # Storage (lokal disk; keyin S3)
    storage_dir: str = "/data/storage"

    # Mock OTP — dev rejimida kod log/responsega chiqadi
    otp_mock: bool = True

    # Frontend (havola yaratish uchun)
    frontend_base_url: str = "http://localhost:3000"

    # QR verifikatsiya sahifasi (QR ichidagi URL). Prod'da verify.contractapp.uz
    verify_base_url: str = "http://localhost:3000/verify"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
