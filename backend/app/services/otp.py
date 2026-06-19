"""OTP / SMS — abstract interface.

In the MVP, MockSmsProvider is used (the code is printed to the log/response).
Later, add an EskizProvider or PlayMobileProvider and only this spot is swapped out.
"""
from abc import ABC, abstractmethod

from app.core.config import settings

# In-memory OTP store (MVP). In production this will be Redis/TTL.
_otp_store: dict[str, str] = {}


class SmsProvider(ABC):
    @abstractmethod
    def send(self, phone: str, message: str) -> None: ...


class MockSmsProvider(SmsProvider):
    """Does not send SMS — logs the code (for dev)."""

    def send(self, phone: str, message: str) -> None:
        print(f"[MOCK SMS] -> {phone}: {message}")


def get_sms_provider() -> SmsProvider:
    # Later: if not settings.otp_mock: return EskizProvider(...)
    return MockSmsProvider()


def generate_and_send_otp(phone: str) -> str | None:
    """Generates, stores, and sends a code. In mock mode it returns the code (dev convenience)."""
    # A non-deterministic code is needed; a simple approach (MVP):
    code = str(abs(hash(phone)) % 900000 + 100000)
    _otp_store[phone] = code
    get_sms_provider().send(phone, f"Contract Flow tasdiqlash kodi: {code}")
    return code if settings.otp_mock else None


def verify_otp(phone: str, code: str) -> bool:
    expected = _otp_store.get(phone)
    if expected and expected == code:
        _otp_store.pop(phone, None)
        return True
    # Dev convenience: in mock mode 000000 always works
    return settings.otp_mock and code == "000000"
