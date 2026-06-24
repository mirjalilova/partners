"""Admin (Lawyer) panel: business profiles + monitoring of all contracts."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.crypto import decrypt_dict, decrypt_str, encrypt_str
from app.core.security import hash_password
from app.db.session import get_db
from app.models.enums import SignerRole, UserRole
from app.models.models import (
    AuditLog,
    Business,
    BusinessSeal,
    Contract,
    Plan,
    Signature,
    Template,
    User,
)
from app.schemas.schemas import (
    BusinessCreate,
    BusinessDetailOut,
    BusinessOut,
    BusinessUpdate,
    ContractDetail,
    ContractOut,
    PlanCreate,
    PlanOut,
    PlanUpdate,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/businesses", response_model=BusinessOut, dependencies=[Depends(require_admin)])
def create_business(body: BusinessCreate, db: Session = Depends(get_db)) -> Business:
    """Creates a profile + Business Owner user for each business."""
    if db.scalar(select(User).where(User.email == body.owner_email)):
        raise HTTPException(status_code=400, detail="Bu email allaqachon mavjud")

    business = Business(name=body.name)
    db.add(business)
    db.flush()  # to obtain business.id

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
        status=business.status,
        created_at=business.created_at,
        owner_full_name=owner.full_name if owner else None,
        owner_email=owner.email if owner else None,
        owner_phone=owner.phone if owner else None,
        owner_position=owner.position if owner else None,
        owner_password=decrypt_str(owner.password_enc) if owner else None,
        templates_count=templates_count or 0,
        contracts_count=contracts_count or 0,
    )


@router.patch("/businesses/{business_id}", response_model=BusinessDetailOut, dependencies=[Depends(require_admin)])
def update_business(business_id: int, body: BusinessUpdate, db: Session = Depends(get_db)) -> BusinessDetailOut:
    """Edit a partner profile and its owner account (admin)."""
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(status_code=404, detail="Hamkor topilmadi")
    if body.name is not None:
        business.name = body.name
    if body.status is not None:
        if body.status not in ("active", "suspended", "blocked"):
            raise HTTPException(status_code=400, detail="Status noto'g'ri")
        business.status = body.status
    owner = db.get(User, business.owner_user_id) if business.owner_user_id else None
    if owner:
        if body.owner_full_name is not None:
            owner.full_name = body.owner_full_name
        if body.owner_phone is not None:
            owner.phone = body.owner_phone or None
        if body.owner_position is not None:
            owner.position = body.owner_position or None
        if body.owner_email is not None and body.owner_email != owner.email:
            if db.scalar(select(User).where(User.email == body.owner_email, User.id != owner.id)):
                raise HTTPException(status_code=400, detail="Bu email allaqachon band")
            owner.email = body.owner_email
        if body.owner_password:
            owner.password_hash = hash_password(body.owner_password)
            owner.password_enc = encrypt_str(body.owner_password)
    db.commit()
    return business_detail(business_id, db)


@router.get("/contracts", response_model=list[ContractOut], dependencies=[Depends(require_admin)])
def list_all_contracts(db: Session = Depends(get_db)) -> list[Contract]:
    """The admin monitors all contracts in real time."""
    return list(db.scalars(select(Contract).order_by(Contract.id.desc())))


@router.get("/contracts/{contract_id}", response_model=ContractDetail, dependencies=[Depends(require_admin)])
def contract_detail(contract_id: int, db: Session = Depends(get_db)) -> ContractDetail:
    """Full contract detail: parties, values, signatures, hash and audit trail."""
    contract = db.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    template = db.get(Template, contract.template_id)
    business = db.get(Business, contract.business_id)
    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == contract.business_id))
    client_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.client
        )
    )
    owner_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.owner
        )
    )
    audit = list(
        db.scalars(
            select(AuditLog).where(AuditLog.contract_id == contract.id).order_by(AuditLog.id.asc())
        )
    )
    return ContractDetail(
        id=contract.id,
        public_id=contract.public_id,
        status=contract.status,
        template_title=template.title if template else "—",
        business_name=business.name if business else None,
        client_name=contract.client_name,
        client_phone=contract.client_phone,
        created_at=contract.created_at,
        approved_at=contract.approved_at,
        revoked_at=contract.revoked_at,
        verification_code=contract.verification_code,
        pdf_sha256=contract.pdf_sha256,
        variables=template.variables if template else [],
        owner_values=contract.variable_values or {},
        client_values=decrypt_dict(contract.client_data_encrypted),
        client_signature=client_sig.signature_image if client_sig else None,
        owner_signature=(owner_sig.signature_image if owner_sig else None) or (seal.signature_image if seal else None),
        owner_seal=seal.seal_image if seal else None,
        has_pdf=bool(contract.pdf_path),
        audit=audit,
    )


# ---------- Subscription plans (tariffs) ----------
@router.get("/plans", response_model=list[PlanOut], dependencies=[Depends(require_admin)])
def list_plans(db: Session = Depends(get_db)) -> list[Plan]:
    """All plans (incl. inactive) for the admin to manage."""
    return list(db.scalars(select(Plan).order_by(Plan.sort_order, Plan.months, Plan.id)))


@router.post("/plans", response_model=PlanOut, dependencies=[Depends(require_admin)])
def create_plan(body: PlanCreate, db: Session = Depends(get_db)) -> Plan:
    plan = Plan(**body.model_dump())
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.put("/plans/{plan_id}", response_model=PlanOut, dependencies=[Depends(require_admin)])
def update_plan(plan_id: int, body: PlanUpdate, db: Session = Depends(get_db)) -> Plan:
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Tarif topilmadi")
    for k, v in body.model_dump().items():
        setattr(plan, k, v)
    db.commit()
    db.refresh(plan)
    return plan


@router.delete("/plans/{plan_id}", dependencies=[Depends(require_admin)])
def delete_plan(plan_id: int, db: Session = Depends(get_db)) -> dict:
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Tarif topilmadi")
    db.delete(plan)
    db.commit()
    return {"ok": True}
