"""OTP / SMS — abstract interfeys.

MVP'da MockSmsProvider ishlatiladi (kod log/responsega chiqadi).
Keyin EskizProvider yoki PlayMobileProvider qo'shib, faqat shu joyni almashtiriladi.
"""
from abc import ABC, abstractmethod

from app.core.config import settings

# In-memory OTP do'koni (MVP). Productionda Redis/TTL bo'ladi.
_otp_store: dict[str, str] = {}


class SmsProvider(ABC):
    @abstractmethod
    def send(self, phone: str, message: str) -> None: ...


class MockSmsProvider(SmsProvider):
    """SMS yubormaydi — kodni log qiladi (dev uchun)."""

    def send(self, phone: str, message: str) -> None:
        print(f"[MOCK SMS] -> {phone}: {message}")


def get_sms_provider() -> SmsProvider:
    # Keyin: if not settings.otp_mock: return EskizProvider(...)
    return MockSmsProvider()


def generate_and_send_otp(phone: str) -> str | None:
    """Kod yaratadi, saqlaydi, yuboradi. Mock rejimda kodni qaytaradi (dev qulayligi)."""
    # Deterministik bo'lmagan kod kerak; sodda usul (MVP):
    code = str(abs(hash(phone)) % 900000 + 100000)
    _otp_store[phone] = code
    get_sms_provider().send(phone, f"Contract Flow tasdiqlash kodi: {code}")
    return code if settings.otp_mock else None


def verify_otp(phone: str, code: str) -> bool:
    expected = _otp_store.get(phone)
    if expected and expected == code:
        _otp_store.pop(phone, None)
        return True
    # Dev qulayligi: mock rejimda 000000 har doim ishlaydi
    return settings.otp_mock and code == "000000"
