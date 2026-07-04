"""Business Owner: selects a template to create a contract, gets a link, confirms."""
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owner
from app.core.config import settings
from app.core.phones import normalize_phone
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
from app.core.security import verify_password
from app.services.pdf import render_contract_pdf, render_html_contract_pdf
from app.services.qr import generate_qr_data_url, sha256_file
from app.services.storage import storage

router = APIRouter(prefix="/contracts", tags=["contracts"])


@router.post("", response_model=ContractLinkOut, dependencies=[Depends(require_owner)])
def create_contract(
    body: ContractCreate, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> ContractLinkOut:
    """The BO selects a template, enters the terms -> a dedicated link is created for the client."""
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
        client_phone_norm=normalize_phone(body.client_phone),
        access_code=(body.access_code or "").strip() or None,
        client_signature_required=body.client_signature_required,
        excluded_sections=body.excluded_sections or [],
        link_token=secrets.token_urlsafe(24),
        verification_token=secrets.token_urlsafe(16),
        verification_code=f"{secrets.randbelow(10000):04d}",
        status=ContractStatus.sent,
    )
    db.add(contract)
    db.flush()  # to obtain the id

    # Contract number: AA/DDMM-{business_id}-{N}
    #  AA = initials from the owner's name; DDMM = creation date; N = this business's contract count
    now = datetime.now(timezone.utc)
    parts = [p for p in (owner.full_name or "").split() if p]
    initials = "".join(p[0] for p in parts[:2]).upper() or "XX"
    if len(initials) == 1:
        initials = (initials + (parts[0][1:2] if parts else "X")).upper()
    seq = db.scalar(
        select(func.count()).select_from(Contract).where(Contract.business_id == owner.business_id)
    ) or 1
    contract.public_id = f"{initials}-{now.strftime('%d%m')}-{owner.business_id}-{seq}"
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
    """Contracts in the owner's own cabinet; for admin there is /admin/contracts."""
    stmt = select(Contract).order_by(Contract.id.desc())
    if user.role == UserRole.owner:
        stmt = stmt.where(Contract.business_id == user.business_id)
    return list(db.scalars(stmt))


@router.get("/{contract_id}/preview", dependencies=[Depends(require_owner)])
def preview_contract(
    contract_id: int, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> dict:
    """Render the full contract (owner + client data) so the BO can read it before confirming."""
    from app.core.crypto import decrypt_dict
    from app.services.pdf import apply_optional, format_iso_dates, render_filled_html

    contract = db.get(Contract, contract_id)
    if not contract or contract.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    template = db.get(Template, contract.template_id)
    if not template.content:
        return {"html": "<p>Bu shablon faylga asoslangan — oldindan ko'rib bo'lmaydi.</p>"}

    ctx: dict = {}
    ctx.update(format_iso_dates(contract.variable_values or {}))
    ctx.update(format_iso_dates(decrypt_dict(contract.client_data_encrypted)))
    ctx["client_name"] = contract.client_name or ""
    ctx["client_phone"] = contract.client_phone or ""

    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    content = apply_optional(template.content, contract.excluded_sections)
    return {"html": render_filled_html(content, ctx, logo=seal.logo_image if seal else None)}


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
    """After the client signs, the BO confirms with their account password -> signature+seal applied, PDF generated."""
    contract = db.get(Contract, contract_id)
    if not contract or contract.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    if contract.status != ContractStatus.client_signed:
        raise HTTPException(status_code=400, detail="Mijoz hali imzolamagan")

    # The owner must open and read the contract, then tick the acknowledgement box
    if not body.acknowledged:
        raise HTTPException(status_code=400, detail="Avval shartnomani o'qib, tasdiqlash katagini belgilang")

    # The owner confirms with their own account password
    if not verify_password(body.password, owner.password_hash):
        raise HTTPException(status_code=400, detail="Parol noto'g'ri")

    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    client_sig = db.scalar(
        select(Signature).where(
            Signature.contract_id == contract.id, Signature.signed_by == SignerRole.client
        )
    )

    # Save the BO's signature
    db.add(
        Signature(
            contract_id=contract.id,
            signed_by=SignerRole.owner,
            signature_image=(seal.signature_image if seal else "") or "",
        )
    )

    # Assemble the PDF context: BO values + client values (dates -> dd/mm/yyyy)
    from app.core.crypto import decrypt_dict
    from app.services.pdf import format_iso_dates

    context: dict = {}
    context.update(format_iso_dates(contract.variable_values or {}))
    context.update(format_iso_dates(decrypt_dict(contract.client_data_encrypted)))
    context["client_name"] = contract.client_name or ""

    # Signature + seal block (automatically appended to the end of the document)
    signatures = {
        "client_name": contract.client_name or "",
        "client_signature": client_sig.signature_image if client_sig else None,
        "owner_name": owner.full_name,
        "owner_signature": seal.signature_image if seal else None,
        "owner_seal": seal.seal_image if seal else None,
    }

    # QR — verification URL (with the Contract ID)
    verify_url = f"{settings.verify_base_url}/{contract.public_id}"
    verification = {
        "qr": generate_qr_data_url(verify_url),
        "public_id": contract.public_id,
        "code": contract.verification_code,
        "url": verify_url,
    }

    template = db.get(Template, contract.template_id)
    if template.content:
        # Main method — manually created HTML template (with QR + signatures + logo).
        # Drop the optional sections the owner turned off for this contract.
        from app.services.pdf import apply_optional
        content = apply_optional(template.content, contract.excluded_sections)
        pdf_path = render_html_contract_pdf(content, context, signatures, verification, logo=seal.logo_image if seal else None)
    else:
        # Legacy method — .docx file
        pdf_path = render_contract_pdf(template.docx_file_path, context)

    # Compute the document hash (for authenticity verification)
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
    """Revoke the contract — verification becomes VERIFICATION FAILED."""
    contract = db.get(Contract, contract_id)
    if not contract or contract.business_id != owner.business_id:
        raise HTTPException(status_code=404, detail="Shartnoma topilmadi")
    contract.status = ContractStatus.revoked
    contract.revoked_at = datetime.now(timezone.utc)
    db.commit()
    log_action(db, contract.id, "contract_revoked", request)
    db.refresh(contract)
    return contract


# ---------- BO signature + seal (save in advance) ----------
@router.get("/seal/me", dependencies=[Depends(require_owner)])
def get_seal(db: Session = Depends(get_db), owner: User = Depends(require_owner)) -> dict:
    """Returns the Business Owner's saved signature and seal (for display on the frontend)."""
    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    return {
        "signature_image": seal.signature_image if seal else None,
        "seal_image": seal.seal_image if seal else None,
        "logo_image": seal.logo_image if seal else None,
    }


@router.put("/seal/me", dependencies=[Depends(require_owner)])
def upsert_seal(
    body: SealUpsert, db: Session = Depends(get_db), owner: User = Depends(require_owner)
) -> dict:
    """The Business Owner saves their signature and seal in advance."""
    seal = db.scalar(select(BusinessSeal).where(BusinessSeal.business_id == owner.business_id))
    if not seal:
        seal = BusinessSeal(business_id=owner.business_id)
        db.add(seal)
    if body.signature_image is not None:
        seal.signature_image = body.signature_image
    if body.seal_image is not None:
        seal.seal_image = body.seal_image
    if body.logo_image is not None:
        seal.logo_image = body.logo_image
    db.commit()
    return {"ok": True}
