"""Business Owner: shablon tanlab shartnoma yaratadi, havola oladi, tasdiqlaydi."""
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owner
from app.core.config import settings
from app.db.session import get_db
from app.models.enums import ContractStatus, SignerRole, UserRole
from app.models.models import BusinessSeal, Contract, Signature, Template, User
from app.schemas.schemas import (
    ContractCreate,
    ContractLinkOut,
    ContractOut,
    OwnerConfirm,
    SealUpsert,
)
from app.services.audit import log_action
from app.services.otp import verify_otp
from app.services.pdf import render_contract_pdf, render_html_contract_pdf
from app.services.qr import generate_qr_data_url, sha256_file
from app.services.storage import storage

router = APIRouter(prefix="/contracts", tags=["contracts"])


@router.post("", response_model=ContractLinkOut, dependencies=[Depends(require_owner)])
def create_contract(
    body: ContractCreate, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> ContractLinkOut:
    """BO shablon tanlaydi, shartlarni kiritadi -> mijoz uchun maxsus havola yaratiladi."""
    template = db.get(Template, body.template_id)
    if not template or template.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shablon topilmadi")

    contract = Contract(
        template_id=template.id,
        business_id=owner.business_id,
        owner_id=owner.id,
        variable_values=body.variable_values,
        client_name=body.client_name,
        client_phone=body.client_phone,
        link_token=secrets.token_urlsafe(24),
        verification_token=secrets.token_urlsafe(16),
        verification_code=f"{secrets.randbelow(10000):04d}",
        status=ContractStatus.sent,
    )
    db.add(contract)
    db.flush()  # id olish uchun

    # Contract ID — CT-YIL-000123
    contract.public_id = f"CT-{datetime.now(timezone.utc).year}-{contract.id:06d}"
    db.commit()
    db.refresh(contract)
    log_action(db, contract.id, "contract_created", None)

    client_url = f"{settings.frontend_base_url}/sign/{contract.link_token}"
    return ContractLinkOut(
        contract_id=contract.id, link_token=contract.link_token, client_url=client_url
    )


@router.get("", response_model=list[ContractOut])
def list_contracts(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[Contract]:
    """Owner o'z kabinetidagi shartnomalar; admin uchun /admin/contracts bor."""
    stmt = select(Contract).order_by(Contract.id.desc())
    if user.role == UserRole.owner:
        stmt = stmt.where(Contract.business_id == user.business_id)
    return list(db.scalars(stmt))


@router.post(
    "/{contract_id}/confirm", response_model=ContractOut, dependencies=[Depends(require_owner)]
)
def confirm_contract(
    contract_id: int,
    body: OwnerConfirm,
    request: Request,
    db: Session = Depends(get_db),
    owner: User = Depends(require_owner),
) -> Contract:
    """Mijoz imzolagach BO PIN/SMS bilan tasdiqlaydi -> imzo+muhr qo'yiladi, PDF yaratiladi."""
    contract = db.get(Contract, contract_id)
    if not contract or contract.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    if contract.status != ContractStatus.client_signed:
        raise HTTPException(status_code=400, detail="Mijoz hali imzolamagan")

    # PIN/SMS tasdiqlash (mock: 000000 yoki owner telefoniga yuborilgan kod)
    if not verify_otp(owner.phone or owner.email or "owner", body.code):
        raise HTTPException(status_code=400, detail="Tasdiqlash kodi noto'g'ri")

    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    client_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.client
        )
    )

    # BO imzosini saqlash
    db.add(
        Signature(
            contract_id=contract.id,
            signed_by=SignerRole.owner,
            signature_image=(seal.signature_image if seal else "") or "",
        )
    )

    # PDF kontekstini yig'ish: BO qiymatlari + mijoz qiymatlari
    from app.core.crypto import decrypt_dict

    context: dict = {}
    context.update(contract.variable_values or {})
    context.update(decrypt_dict(contract.client_data_encrypted))
    context["client_name"] = contract.client_name or ""

    # Imzo + muhr bloki (hujjat oxiriga avtomatik qo'shiladi)
    signatures = {
        "client_name": contract.client_name or "",
        "client_signature": client_sig.signature_image if client_sig else None,
        "owner_name": owner.full_name,
        "owner_signature": seal.signature_image if seal else None,
        "owner_seal": seal.seal_image if seal else None,
    }

    # QR — verifikatsiya URL (Contract ID bilan)
    verify_url = f"{settings.verify_base_url}/{contract.public_id}"
    verification = {
        "qr": generate_qr_data_url(verify_url),
        "public_id": contract.public_id,
        "code": contract.verification_code,
        "url": verify_url,
    }

    template = db.get(Template, contract.template_id)
    if template.content:
        # Asosiy usul — qo'lda yaratilgan HTML shablon (QR + imzolar bilan)
        pdf_path = render_html_contract_pdf(template.content, context, signatures, verification)
    else:
        # Eski usul — .docx fayl
        pdf_path = render_contract_pdf(template.docx_file_path, context)

    # Hujjat hashini hisoblash (haqiqiylikni tekshirish uchun)
    contract.pdf_path = pdf_path
    contract.pdf_sha256 = sha256_file(pdf_path)
    contract.status = ContractStatus.completed
    contract.approved_by_id = owner.id
    contract.approver_position = owner.position
    contract.approved_at = datetime.now(timezone.utc)
    db.commit()
    log_action(db, contract.id, "owner_approved", request)
    db.refresh(contract)
    return contract


@router.get("/{contract_id}/pdf")
def download_pdf(
    contract_id: int, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> FileResponse:
    contract = db.get(Contract, contract_id)
    if not contract or not contract.pdf_path or not storage.exists(contract.pdf_path):
        raise HTTPException(status_code=404, detail="PDF topilmadi")
    if user.role == UserRole.owner and contract.business_id != user.business_id:
        raise HTTPException(status_code=403, detail="Ruxsat yo'q")
    log_action(db, contract.id, "pdf_downloaded", request)
    return FileResponse(contract.pdf_path, media_type="application/pdf", filename=f"{contract.public_id or contract.id}.pdf")


@router.post("/{contract_id}/revoke", response_model=ContractOut, dependencies=[Depends(require_owner)])
def revoke_contract(
    contract_id: int, request: Request, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> Contract:
    """Shartnomani bekor qilish — verifikatsiya VERIFICATION FAILED bo'ladi."""
    contract = db.get(Contract, contract_id)
    if not contract or contract.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    contract.status = ContractStatus.revoked
    contract.revoked_at = datetime.now(timezone.utc)
    db.commit()
    log_action(db, contract.id, "contract_revoked", request)
    db.refresh(contract)
    return contract


# ---------- BO imzo + muhr (oldindan saqlash) ----------
@router.get("/seal/me", dependencies=[Depends(require_owner)])
def get_seal(db: Session = Depends(get_db), owner: User = Depends(require_owner)) -> dict:
    """Business Owner'ning saqlangan imzo va muhrini qaytaradi (frontda ko'rsatish uchun)."""
    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    return {
        "signature_image": seal.signature_image if seal else None,
        "seal_image": seal.seal_image if seal else None,
    }


@router.put("/seal/me", dependencies=[Depends(require_owner)])
def upsert_seal(
    body: SealUpsert, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> dict:
    """Business Owner imzo va muhrini oldindan saqlaydi."""
    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    if not seal:
        seal = BusinessSeal(business_id=owner.business_id)
        db.add(seal)
    if body.signature_image is not None:
        seal.signature_image = body.signature_image
    if body.seal_image is not None:
        seal.seal_image = body.seal_image
    db.commit()
    return {"ok": True}
