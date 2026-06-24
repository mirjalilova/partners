from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api import (
    routes_admin,
    routes_auth,
    routes_categories,
    routes_client,
    routes_contracts,
    routes_public,
    routes_templates,
    routes_verify,
)
from app.core.config import settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.enums import UserRole
from app.models.models import User  # noqa: F401  (to register the models)

app = FastAPI(title=settings.project_name, version="0.1.0")

# CORS — restricted to the frontend origin (PUBLIC_BASE_URL in production)
_cors_origins = [settings.frontend_base_url]
if settings.debug:
    _cors_origins += ["http://localhost:3000", "http://127.0.0.1:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(set(_cors_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_DEV_SECRET = "CHANGE_ME_IN_PRODUCTION"
_DEV_ENC_KEY = "5PdQ36R_heVD_YdHvTrsGHZGkfwAjU_AcX-_7bpNuIw="


def _check_prod_secrets() -> None:
    """Block startup in production (DEBUG=false) when default secrets are still in use."""
    if settings.debug:
        return
    bad = []
    if settings.secret_key in (_DEV_SECRET, ""):
        bad.append("SECRET_KEY")
    if settings.encryption_key == _DEV_ENC_KEY:
        bad.append("ENCRYPTION_KEY")
    if bad:
        raise RuntimeError(f"Set these secrets via env in production: {', '.join(bad)}")


def _seed_admin() -> None:
    """Creates the initial admin (lawyer) user: admin@contract.flow / admin123."""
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
    """Lightweight migration for the MVP — adds new columns to existing tables (idempotent)."""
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
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS access_code VARCHAR(32)",
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS client_signature_required BOOLEAN DEFAULT TRUE NOT NULL",
        "ALTER TABLE businesses ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active' NOT NULL",
        "ALTER TABLE business_seals ADD COLUMN IF NOT EXISTS logo_image TEXT",
    ]
    with engine.begin() as conn:
        for sql in cols:
            conn.execute(text(sql))

    # Add a new value to the enum (outside a transaction)
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
        conn.execute(text("ALTER TYPE contractstatus ADD VALUE IF NOT EXISTS 'revoked'"))


def _seed_plans() -> None:
    """Insert the 3 default tariff plans once, if none exist yet."""
    from app.models.models import Plan

    feats = [
        "Cheksiz shartnomalar",
        "Cheksiz shablonlar",
        "QR tekshiruv va audit jurnali",
        "Imzo zonalari, logo, muhr",
        "E-IMZO (tez orada)",
        "Qo'llab-quvvatlash",
    ]
    with SessionLocal() as db:
        if db.scalar(select(Plan)):
            return
        db.add_all([
            Plan(name="1 oy", months=1, price=199000, discount_percent=0, is_popular=False, sort_order=1, features=feats),
            Plan(name="3 oy", months=3, price=537000, discount_percent=10, is_popular=True, sort_order=2, features=feats),
            Plan(name="1 yil", months=12, price=1790000, discount_percent=25, is_popular=False, sort_order=3, features=feats),
        ])
        db.commit()


@app.on_event("startup")
def on_startup() -> None:
    _check_prod_secrets()
    # MVP: auto-create tables (Alembic migrations also available)
    Base.metadata.create_all(bind=engine)
    _migrate()
    _seed_admin()
    _seed_plans()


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
app.include_router(routes_public.router, prefix=api)
