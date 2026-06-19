from fastapi import Request
from sqlalchemy.orm import Session

from app.models.models import AuditLog


def log_action(db: Session, contract_id: int, action: str, request: Request | None) -> None:
    """Audit trail: every important action is saved with IP/device (legal requirement)."""
    ip = ua = None
    if request is not None:
        ip = request.client.host if request.client else None
        ua = request.headers.get("user-agent")
    db.add(AuditLog(contract_id=contract_id, action=action, ip=ip, user_agent=ua, device=ua))
    db.commit()
