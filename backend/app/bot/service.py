"""DB access + small mappings for the bot. Sync SQLAlchemy; call via asyncio.to_thread."""
from sqlalchemy import select

from app.core.phones import normalize_phone
from app.db.session import SessionLocal
from app.models.models import Contract

_STATUS_EMOJI = {
    "completed": "✅",
    "owner_confirmed": "✅",
    "client_signed": "⏳",
    "sent": "✍️",
    "viewed": "✍️",
    "draft": "✍️",
    "revoked": "🚫",
}
_PDF_STATUSES = {"completed", "owner_confirmed"}


def status_emoji(status: str) -> str:
    return _STATUS_EMOJI.get(status, "•")


def pdf_ready(status: str, pdf_path: str | None) -> bool:
    return status in _PDF_STATUSES and bool(pdf_path)


def _to_dict(c: Contract) -> dict:
    status = c.status.value if hasattr(c.status, "value") else str(c.status)
    return {
        "id": c.id,
        "public_id": c.public_id,
        "status": status,
        "client_phone_norm": c.client_phone_norm,
        "pdf_path": c.pdf_path,
        "link_token": c.link_token,
    }


def contracts_for_phone(phone: str) -> list[dict]:
    norm = normalize_phone(phone)
    if not norm:
        return []
    with SessionLocal() as db:
        rows = db.scalars(
            select(Contract).where(Contract.client_phone_norm == norm).order_by(Contract.id.desc())
        ).all()
        return [_to_dict(c) for c in rows]


def contract_by_public_id(public_id: str) -> dict | None:
    with SessionLocal() as db:
        c = db.scalar(select(Contract).where(Contract.public_id == public_id))
        return _to_dict(c) if c else None


def contract_by_id(contract_id: int) -> dict | None:
    with SessionLocal() as db:
        c = db.get(Contract, contract_id)
        return _to_dict(c) if c else None
