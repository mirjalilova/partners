from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api import (
    routes_admin,
    routes_auth,
    routes_categories,
    routes_client,
    routes_contracts,
    routes_templates,
    routes_verify,
)
from app.core.config import settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.enums import UserRole
from app.models.models import User  # noqa: F401  (modellarni ro'yxatga olish uchun)

app = FastAPI(title=settings.project_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # MVP; productionda frontend domeniga cheklanadi
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _seed_admin() -> None:
    """Dastlabki admin (yurist) foydalanuvchisini yaratadi: admin@contract.flow / admin123."""
    with SessionLocal() as db:
        if not db.scalar(select(User).where(User.role == UserRole.admin)):
            db.add(
                User(
                    full_name="Bosh Admin (Yurist)",
                    email="admin@contract.flow",
                    password_hash=hash_password("admin123"),
                    role=UserRole.admin,
                )
            )
            db.commit()


def _migrate() -> None:
    """MVP uchun yengil migratsiya — mavjud jadvalga yangi ustunlarni qo'shadi (idempotent)."""
    from sqlalchemy import text

    cols = [
        "ALTER TABLE templates ADD COLUMN IF NOT EXISTS content TEXT",
        "ALTER TABLE templates ALTER COLUMN docx_file_path DROP NOT NULL",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS position VARCHAR(120)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_enc TEXT",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS public_id VARCHAR(32)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS verification_token VARCHAR(64)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS verification_code VARCHAR(8)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS pdf_sha256 VARCHAR(64)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1 NOT NULL",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS approved_by_id INTEGER",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS approver_position VARCHAR(120)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP",
    ]
    with engine.begin() as conn:
        for sql in cols:
            conn.execute(text(sql))

    # Enum'ga yangi qiymat qo'shish (transaction tashqarisida)
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
        conn.execute(text("ALTER TYPE contractstatus ADD VALUE IF NOT EXISTS 'revoked'"))


@app.on_event("startup")
def on_startup() -> None:
    # MVP: jadvallarni avtomatik yaratamiz (Alembic migratsiyalari ham mavjud)
    Base.metadata.create_all(bind=engine)
    _migrate()
    _seed_admin()


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": settings.project_name}


api = settings.api_v1_prefix
app.include_router(routes_auth.router, prefix=api)
app.include_router(routes_admin.router, prefix=api)
app.include_router(routes_categories.router, prefix=api)
app.include_router(routes_templates.router, prefix=api)
app.include_router(routes_contracts.router, prefix=api)
app.include_router(routes_client.router, prefix=api)
app.include_router(routes_verify.router, prefix=api)
