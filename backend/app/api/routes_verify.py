"""Public verification (when the QR is scanned) — no login required."""
import hmac

from fastapi import APIRouter, Depends, HTTPException, Query, Request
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


# NOTE: the /audit and /pdf routes are defined BEFORE the catch-all /{public_id:path}
# so that a public_id containing "/" (e.g. "AA/1906-2-1") still routes correctly.
def _check_code(contract, code: str) -> None:
    """Sensitive resources (PDF, audit) require the Verification Code printed on the document.
    Constant-time compare to avoid leaking the code via response timing."""
    expected = contract.verification_code or ""
    if not expected or not hmac.compare_digest((code or "").strip(), expected):
        raise HTTPException(status_code=403, detail="Verification Code noto'g'ri")


@router.get("/{public_id:path}/audit", response_model=list[AuditEntry])
def audit_report(public_id: str, code: str = Query(""), db: Session = Depends(get_db)) -> list[AuditLog]:
    """Immutable audit trail (as evidence) — requires the Verification Code."""
    contract = _get(db, public_id)
    _check_code(contract, code)
    return list(
        db.scalars(
            select(AuditLog).where(AuditLog.contract_id == contract.id).order_by(AuditLog.id.asc())
        )
    )


@router.get("/{public_id:path}/pdf")
def public_pdf(public_id: str, code: str = Query(""), db: Session = Depends(get_db)) -> FileResponse:
    """Approved PDF — viewing requires the Verification Code printed on the document."""
    contract = _get(db, public_id)
    _check_code(contract, code)
    if not contract.pdf_path or not storage.exists(contract.pdf_path):
        raise HTTPException(status_code=404, detail="PDF topilmadi")
    safe_name = public_id.replace("/", "-")
    return FileResponse(contract.pdf_path, media_type="application/pdf", filename=f"{safe_name}.pdf")


@router.get("/{public_id:path}", response_model=VerificationResult)
def verify(public_id: str, request: Request, db: Session = Depends(get_db)) -> VerificationResult:
    """Checks the Contract ID, status, hash, and that it has not been revoked."""
    contract = _get(db, public_id)
    log_action(db, contract.id, "qr_verified", request)

    base = f"/verify/{public_id}"
    company = db.get(Business, contract.business_id)
    client_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.client
        )
    )

    if contract.status == ContractStatus.revoked:
        return VerificationResult(valid=False, status=contract.status, reason="Shartnoma bekor qilingan", public_id=public_id)
    if contract.status != ContractStatus.completed:
        return VerificationResult(valid=False, status=contract.status, reason="Shartnoma hali tasdiqlanmagan", public_id=public_id)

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
