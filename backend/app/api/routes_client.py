"""Client portal (no login) — works via a link token."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.crypto import encrypt_dict
from app.db.session import get_db
from app.models.enums import ContractStatus, SignerRole
from app.models.models import Contract, Signature, Template
from app.schemas.schemas import (
    ClientContractView,
    ClientSubmit,
    OtpRequest,
    OtpVerify,
)
from app.services.audit import log_action
from app.services.otp import generate_and_send_otp, verify_otp

router = APIRouter(prefix="/sign", tags=["client"])


def _get_contract_by_token(db: Session, token: str) -> Contract:
    contract = db.scalar(select(Contract).where(Contract.link_token == token))
    if not contract:
        raise HTTPException(status_code=404, detail="Havola noto'g'ri yoki eskirgan")
    return contract


@router.get("/{token}", response_model=ClientContractView)
def view_contract(token: str, request: Request, db: Session = Depends(get_db)) -> ClientContractView:
    """The client opens the link -> the contract is shown, status becomes 'viewed'."""
    contract = _get_contract_by_token(db, token)
    template = db.get(Template, contract.template_id)

    if contract.status == ContractStatus.sent:
        contract.status = ContractStatus.viewed
        db.commit()
        log_action(db, contract.id, "viewed", request)

    client_vars = [v for v in (template.variables or []) if v.get("filled_by") == "client"]
    return ClientContractView(
        contract_id=contract.id,
        template_title=template.title,
        status=contract.status,
        client_variables=client_vars,
        owner_values=contract.variable_values or {},
    )


@router.post("/{token}/otp/request")
def request_otp(token: str, body: OtpRequest, db: Session = Depends(get_db)) -> dict:
    """Send an OTP to the client's phone number (mock: the code is returned in the response)."""
    _get_contract_by_token(db, token)
    code = generate_and_send_otp(body.phone)
    return {"sent": True, "mock_code": code}  # mock_code is removed in production


@router.post("/{token}/otp/verify")
def verify_phone(token: str, body: OtpVerify, db: Session = Depends(get_db)) -> dict:
    _get_contract_by_token(db, token)
    if not verify_otp(body.phone, body.code):
        raise HTTPException(status_code=400, detail="Kod noto'g'ri")
    return {"verified": True}


@router.post("/{token}/submit", response_model=ClientContractView)
def submit_and_sign(
    token: str, body: ClientSubmit, request: Request, db: Session = Depends(get_db)
) -> ClientContractView:
    """The client enters data + signs on the canvas. (OTP must have been verified first.)"""
    contract = _get_contract_by_token(db, token)
    if contract.status in (ContractStatus.client_signed, ContractStatus.owner_confirmed, ContractStatus.completed):
        raise HTTPException(status_code=400, detail="Shartnoma allaqachon imzolangan")

    # Confidential data is stored encrypted
    contract.client_name = body.client_name
    contract.client_phone = body.client_phone
    contract.client_data_encrypted = encrypt_dict(body.client_values)

    db.add(
        Signature(
            contract_id=contract.id,
            signed_by=SignerRole.client,
            signature_image=body.signature_image,
            signed_at=datetime.now(timezone.utc),
        )
    )
    contract.status = ContractStatus.client_signed
    db.commit()
    log_action(db, contract.id, "client_signed", request)

    template = db.get(Template, contract.template_id)
    return ClientContractView(
        contract_id=contract.id,
        template_title=template.title,
        status=contract.status,
        client_variables=[],
        owner_values=contract.variable_values or {},
    )
