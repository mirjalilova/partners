"""Public, unauthenticated endpoints the frontend needs (e.g. pricing plans)."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.models import Plan
from app.schemas.schemas import PlanOut

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/plans", response_model=list[PlanOut])
def list_active_plans(db: Session = Depends(get_db)) -> list[Plan]:
    """Active subscription plans for the owner pricing page (no auth)."""
    return list(
        db.scalars(
            select(Plan).where(Plan.is_active.is_(True)).order_by(Plan.sort_order, Plan.months, Plan.id)
        ).all()
    )
