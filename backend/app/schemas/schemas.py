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
    email: str | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


# ---------- Business (created by admin) ----------
class BusinessCreate(BaseModel):
    name: str
    owner_full_name: str
    owner_email: str
    owner_password: str
    owner_phone: str | None = None


class BusinessUpdate(BaseModel):
    name: str | None = None
    owner_full_name: str | None = None
    owner_email: str | None = None
    owner_phone: str | None = None
    owner_position: str | None = None
    owner_password: str | None = None
    status: str | None = None  # active | suspended | blocked


class OwnerRegister(BaseModel):
    business_name: str
    full_name: str
    email: str
    phone: str | None = None
    password: str


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    status: str = "active"
    owner_user_id: int | None
    created_at: datetime


class BusinessDetailOut(BaseModel):
    id: int
    name: str
    status: str = "active"
    created_at: datetime
    owner_full_name: str | None = None
    owner_email: str | None = None
    owner_phone: str | None = None
    owner_position: str | None = None
    owner_password: str | None = None     # decrypted (for the admin to view)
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
    content: str  # HTML text, with {{key}} placeholders
    variables: list[VariableMeta]


class TemplateUpdate(BaseModel):
    title: str
    content: str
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
    variable_values: dict  # owner-side variables entered by the BO
    client_name: str | None = None
    client_phone: str | None = None
    access_code: str | None = None  # code the owner shares with the client to open the link
    client_signature_required: bool = True  # owner toggles before sending; default required
    excluded_sections: list[str] = []  # optional template sections the owner turned off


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


# ---------- Verification (public) ----------
class VerificationResult(BaseModel):
    valid: bool
    status: ContractStatus
    reason: str | None = None          # reason if it failed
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


class ContractDetail(BaseModel):
    id: int
    public_id: str | None
    status: ContractStatus
    template_title: str
    business_name: str | None
    client_name: str | None
    client_phone: str | None
    created_at: datetime
    approved_at: datetime | None
    revoked_at: datetime | None
    verification_code: str | None
    pdf_sha256: str | None
    variables: list[VariableMeta]
    owner_values: dict
    client_values: dict
    client_signature: str | None
    owner_signature: str | None
    owner_seal: str | None
    has_pdf: bool
    audit: list[AuditEntry]


# ---------- Client portal (public) ----------
class ClientContractView(BaseModel):
    contract_id: int
    template_title: str
    status: ContractStatus
    client_variables: list[VariableMeta]  # the ones the client must fill in
    owner_values: dict                    # the ones the BO pre-entered (for preview)
    needs_code: bool = False              # true if an access code is required first
    client_signature_required: bool = True  # whether the client must draw a signature


class AccessCheck(BaseModel):
    code: str


class ClientPreview(BaseModel):
    client_name: str = ""
    client_phone: str = ""
    client_values: dict = {}


class ClientSubmit(BaseModel):
    client_name: str
    client_phone: str
    client_values: dict          # client-side variables (passport, etc.)
    signature_image: str = ""    # canvas signature (data URL); may be empty if optional


class OtpRequest(BaseModel):
    phone: str


class OtpVerify(BaseModel):
    phone: str
    code: str


# ---------- Owner confirmation ----------
class OwnerConfirm(BaseModel):
    password: str  # the owner confirms with their own account password
    acknowledged: bool = False  # owner ticked "I have read the contract" before confirming


class SealUpsert(BaseModel):
    signature_image: str | None = None
    seal_image: str | None = None
    logo_image: str | None = None


# ---------- Subscription tiers (Basic / Pro / Max) ----------
class TierBase(BaseModel):
    name: str
    name_ru: str | None = None
    name_en: str | None = None
    price_1mo: int = 0
    price_3mo: int = 0
    price_1yr: int = 0
    is_popular: bool = False
    is_active: bool = True
    sort_order: int = 0
    features: list[str] = []
    features_ru: list[str] | None = None
    features_en: list[str] | None = None


class TierCreate(TierBase):
    pass


class TierUpdate(TierBase):
    pass


class TierOut(TierBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
