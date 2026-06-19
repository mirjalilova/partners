"""Admin (Yurist) paneli: biznes profillari + barcha shartnomalar monitoringi."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.crypto import decrypt_str, encrypt_str
from app.core.security import hash_password
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.models import Business, Contract, User
from app.schemas.schemas import (
    BusinessCreate,
    BusinessDetailOut,
    BusinessOut,
    ContractOut,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/businesses", response_model=BusinessOut, dependencies=[Depends(require_admin)])
def create_business(body: BusinessCreate, db: Session = Depends(get_db)) -> Business:
    """Har bir biznes uchun profil + Business Owner foydalanuvchisini yaratadi."""
    if db.scalar(select(User).where(User.email == body.owner_email)):
        raise HTTPException(status_code=400, detail="Bu email allaqachon mavjud")

    business = Business(name=body.name)
    db.add(business)
    db.flush()  # business.id olish uchun

    owner = User(
        full_name=body.owner_full_name,
        email=body.owner_email,
        phone=body.owner_phone,
        password_hash=hash_password(body.owner_password),
        password_enc=encrypt_str(body.owner_password),
        role=UserRole.owner,
        business_id=business.id,
    )
    db.add(owner)
    db.flush()

    business.owner_user_id = owner.id
    db.commit()
    db.refresh(business)
    return business


@router.get("/businesses", response_model=list[BusinessOut], dependencies=[Depends(require_admin)])
def list_businesses(db: Session = Depends(get_db)) -> list[Business]:
    return list(db.scalars(select(Business).order_by(Business.id.desc())))


@router.get("/businesses/{business_id}", response_model=BusinessDetailOut, dependencies=[Depends(require_admin)])
def business_detail(business_id: int, db: Session = Depends(get_db)) -> BusinessDetailOut:
    from app.models.models import Template

    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(status_code=404, detail="Biznes topilmadi")
    owner = db.get(User, business.owner_user_id) if business.owner_user_id else None
    templates_count = db.scalar(
        select(func.count()).select_from(Template).where(Template.business_id == business_id)
    )
    contracts_count = db.scalar(
        select(func.count()).select_from(Contract).where(Contract.business_id == business_id)
    )
    return BusinessDetailOut(
        id=business.id,
        name=business.name,
        created_at=business.created_at,
        owner_full_name=owner.full_name if owner else None,
        owner_email=owner.email if owner else None,
        owner_phone=owner.phone if owner else None,
        owner_position=owner.position if owner else None,
        owner_password=decrypt_str(owner.password_enc) if owner else None,
        templates_count=templates_count or 0,
        contracts_count=contracts_count or 0,
    )


@router.get("/contracts", response_model=list[ContractOut], dependencies=[Depends(require_admin)])
def list_all_contracts(db: Session = Depends(get_db)) -> list[Contract]:
    """Admin barcha shartnomalarni real vaqt rejimida kuzatadi."""
    return list(db.scalars(select(Contract).order_by(Contract.id.desc())))
