"""Ochiq verifikatsiya (QR skan qilinganda) — login talab qilinmaydi."""
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.enums import ContractStatus, SignerRole
from app.models.models import AuditLog, Business, Contract, Signature
from app.schemas.schemas import AuditEntry, VerificationResult
from app.services.audit import log_action
from app.services.qr import sha256_file
from app.services.storage import storage

router = APIRouter(prefix="/verify", tags=["verify"])


def _get(db: Session, public_id: str) -> Contract:
    contract = db.scalar(select(Contract).where(Contract.public_id == public_id))
    if not contract:
        raise HTTPException(status_code=404, detail="Bunday Contract ID topilmadi")
    return contract


@router.get("/{public_id}", response_model=VerificationResult)
def verify(public_id: str, request: Request, db: Session = Depends(get_db)) -> VerificationResult:
    """Contract ID, status, hash va bekor qilinmaganligini tekshiradi."""
    contract = _get(db, public_id)
    log_action(db, contract.id, "qr_verified", request)

    base = f"{settings.api_v1_prefix}/verify/{public_id}"
    company = db.get(Business, contract.business_id)
    client_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.client
        )
    )

    # Tekshiruvlar
    if contract.status == ContractStatus.revoked:
        return VerificationResult(valid=False, status=contract.status, reason="Shartnoma bekor qilingan", public_id=public_id)
    if contract.status != ContractStatus.completed:
        return VerificationResult(valid=False, status=contract.status, reason="Shartnoma hali tasdiqlanmagan", public_id=public_id)

    # Hash mosligini tekshirish (PDF o'zgartirilmaganmi)
    hash_match = bool(
        contract.pdf_sha256 and contract.pdf_path and storage.exists(contract.pdf_path)
        and sha256_file(contract.pdf_path) == contract.pdf_sha256
    )
    if not hash_match:
        return VerificationResult(
            valid=False, status=contract.status, reason="Hujjat hash mos kelmadi (o'zgartirilgan)",
            public_id=public_id, hash_match=False,
        )

    return VerificationResult(
        valid=True,
        status=contract.status,
        public_id=public_id,
        company=company.name if company else None,
        approved_at=contract.approved_at,
        client_signature_present=client_sig is not None,
        hash_match=True,
        pdf_url=f"{base}/pdf",
        audit_url=f"{base}/audit",
    )


@router.get("/{public_id}/audit", response_model=list[AuditEntry])
def audit_report(public_id: str, db: Session = Depends(get_db)) -> list[AuditLog]:
    """O'zgartirib bo'lmaydigan audit trail (dalil sifatida)."""
    contract = _get(db, public_id)
    return list(
        db.scalars(
            select(AuditLog).where(AuditLog.contract_id == contract.id).order_by(AuditLog.id.asc())
        )
    )


@router.get("/{public_id}/pdf")
def public_pdf(public_id: str, db: Session = Depends(get_db)) -> FileResponse:
    """Tasdiqlangan PDF — QR orqali ochiq ko'rish."""
    contract = _get(db, public_id)
    if not contract.pdf_path or not storage.exists(contract.pdf_path):
        raise HTTPException(status_code=404, detail="PDF topilmadi")
    return FileResponse(contract.pdf_path, media_type="application/pdf", filename=f"{public_id}.pdf")
