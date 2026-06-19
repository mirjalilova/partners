"""Mijoz maxfiy ma'lumotlarini (pasport va h.k.) shifrlash — Fernet (AES)."""
import json

from cryptography.fernet import Fernet

from app.core.config import settings

_fernet = Fernet(settings.encryption_key.encode())


def encrypt_dict(data: dict) -> str:
    raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
    return _fernet.encrypt(raw).decode("utf-8")


def decrypt_dict(token: str | None) -> dict:
    if not token:
        return {}
    raw = _fernet.decrypt(token.encode("utf-8"))
    return json.loads(raw.decode("utf-8"))


def encrypt_str(value: str) -> str:
    return _fernet.encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_str(token: str | None) -> str | None:
    if not token:
        return None
    try:
        return _fernet.decrypt(token.encode("utf-8")).decode("utf-8")
    except Exception:
        return None
