from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import ContractStatus, TemplateStatus, UserRole


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    user_id: int
    business_id: int | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: str | None
    phone: str | None
    position: str | None = None
    role: UserRole
    business_id: int | None


class ProfileUpdate(BaseModel):
    full_name: str | None = None
    phone: str | None = None
    position: str | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


# ---------- Business (admin yaratadi) ----------
class BusinessCreate(BaseModel):
    name: str
    owner_full_name: str
    owner_email: str
    owner_password: str
    owner_phone: str | None = None


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    owner_user_id: int | None
    created_at: datetime


class BusinessDetailOut(BaseModel):
    id: int
    name: str
    created_at: datetime
    owner_full_name: str | None = None
    owner_email: str | None = None
    owner_phone: str | None = None
    owner_position: str | None = None
    owner_password: str | None = None     # shifrdan ochilgan (admin ko'rishi uchun)
    templates_count: int = 0
    contracts_count: int = 0


# ---------- Template ----------
class VariableMeta(BaseModel):
    key: str
    label: str
    type: str = "text"
    filled_by: str = "owner"  # owner | client


class CategoryCreate(BaseModel):
    name: str
    color: str | None = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    color: str | None


class TemplateBuilderCreate(BaseModel):
    business_id: int
    title: str
    category: str | None = None
    content: str  # HTML matn, {{key}} placeholderlar bilan
    variables: list[VariableMeta]


class TemplateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_id: int
    title: str
    category: str | None
    content: str | None = None
    variables: list[VariableMeta]
    status: TemplateStatus
    created_at: datetime


# ---------- Contract ----------
class ContractCreate(BaseModel):
    template_id: int
    variable_values: dict  # BO kiritgan owner-tomon o'zgaruvchilari
    client_name: str | None = None
    client_phone: str | None = None


class ContractOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    template_id: int
    business_id: int
    client_name: str | None
    client_phone: str | None
    link_token: str
    status: ContractStatus
    pdf_path: str | None
    public_id: str | None = None
    verification_code: str | None = None
    pdf_sha256: str | None = None
    approved_at: datetime | None = None
    created_at: datetime


class ContractLinkOut(BaseModel):
    contract_id: int
    link_token: str
    client_url: str


# ---------- Verifikatsiya (ochiq) ----------
class VerificationResult(BaseModel):
    valid: bool
    status: ContractStatus
    reason: str | None = None          # muvaffaqiyatsiz bo'lsa sabab
    public_id: str | None = None
    company: str | None = None
    approved_at: datetime | None = None
    client_signature_present: bool = False
    hash_match: bool | None = None
    pdf_url: str | None = None
    audit_url: str | None = None


class AuditEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    action: str
    ip: str | None
    device: str | None
    created_at: datetime


# ---------- Client portal (public) ----------
class ClientContractView(BaseModel):
    contract_id: int
    template_title: str
    status: ContractStatus
    client_variables: list[VariableMeta]  # mijoz to'ldirishi kerak bo'lganlari
    owner_values: dict                    # BO oldindan kiritganlari (preview uchun)


class ClientSubmit(BaseModel):
    client_name: str
    client_phone: str
    client_values: dict          # mijoz tomon o'zgaruvchilari (pasport va h.k.)
    signature_image: str         # canvas imzo (data URL)


class OtpRequest(BaseModel):
    phone: str


class OtpVerify(BaseModel):
    phone: str
    code: str


# ---------- Owner confirmation ----------
class OwnerConfirm(BaseModel):
    code: str  # PIN/SMS tasdiqlash kodi


class SealUpsert(BaseModel):
    signature_image: str | None = None
    seal_image: str | None = None
