"""Public, unauthenticated endpoints the frontend needs (e.g. pricing tiers)."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.models import Tier
from app.schemas.schemas import TierOut

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/config")
def public_config() -> dict:
    """Config the frontend needs without auth (e.g. the Telegram bot username)."""
    return {"bot_username": settings.telegram_bot_username}


@router.get("/tiers", response_model=list[TierOut])
def list_active_tiers(db: Session = Depends(get_db)) -> list[Tier]:
    """Active subscription tiers for the owner pricing page (no auth)."""
    return list(
        db.scalars(
            select(Tier).where(Tier.is_active.is_(True)).order_by(Tier.sort_order, Tier.id)
        ).all()
    )
