from datetime import datetime

from sqlalchemy import (
    Boolean,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import (
    ContractStatus,
    SignerRole,
    TemplateStatus,
    UserRole,
)


class Business(Base, TimestampMixin):
    __tablename__ = "businesses"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    # active | suspended | blocked — admin-controlled; non-active blocks owner login/operations.
    # Stored as plain text (not a native PG enum) to keep the lightweight migration simple.
    status: Mapped[str] = mapped_column(String(20), default="active", server_default="active", nullable=False)
    # The admin (lawyer) opens a profile for each business
    owner_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    users: Mapped[list["User"]] = relationship(
        back_populates="business", foreign_keys="User.business_id"
    )
    templates: Mapped[list["Template"]] = relationship(back_populates="business")
    seal: Mapped["BusinessSeal | None"] = relationship(back_populates="business", uselist=False)


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), unique=True, nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    # Encrypted password (Fernet) returned so the admin can show it to the owner
    password_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), nullable=False)
    position: Mapped[str | None] = mapped_column(String(120), nullable=True)  # position (approver)
    # null for admin; the owner's own business for owner
    business_id: Mapped[int | None] = mapped_column(ForeignKey("businesses.id"), nullable=True)

    business: Mapped["Business | None"] = relationship(
        back_populates="users", foreign_keys=[business_id]
    )


class Category(Base, TimestampMixin):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    color: Mapped[str | None] = mapped_column(String(16), nullable=True)  # optional hex color


class Template(Base, TimestampMixin):
    __tablename__ = "templates"

    id: Mapped[int] = mapped_column(primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Manually created template text (HTML, with {{variable}}). The main method.
    content: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Legacy method — .docx upload (optional, backward-compat)
    docx_file_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    # List of {{variable}}s detected inside the .docx and their meta:
    # [{"key": "client_name", "label": "Client name", "type": "text", "filled_by": "client"}]
    variables: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    status: Mapped[TemplateStatus] = mapped_column(
        Enum(TemplateStatus), default=TemplateStatus.draft, nullable=False
    )
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    business: Mapped["Business"] = relationship(back_populates="templates")


class Contract(Base, TimestampMixin):
    __tablename__ = "contracts"

    id: Mapped[int] = mapped_column(primary_key=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("templates.id"), nullable=False)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), nullable=False)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    # Terms entered by the BO (the variables' values)
    variable_values: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    client_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    client_phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Last 9 digits of client_phone — non-unique index for the Telegram bot lookup
    client_phone_norm: Mapped[str | None] = mapped_column(String(9), index=True, nullable=True)
    # Confidential data entered by the client (passport, etc.) — encrypted text
    client_data_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)

    link_token: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    # Access code the owner sets and shares with the client; required to open the link
    access_code: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Whether the client must draw a signature (owner chooses before sending; default yes)
    client_signature_required: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Optional template sections the owner turned OFF for this contract (keys); empty = all kept
    excluded_sections: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    pdf_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    status: Mapped[ContractStatus] = mapped_column(
        Enum(ContractStatus), default=ContractStatus.draft, nullable=False
    )

    # --- QR verification / authenticity ---
    public_id: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, nullable=True)  # CT-2026-000123
    verification_token: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    verification_code: Mapped[str | None] = mapped_column(String(8), nullable=True)  # 4-digit
    pdf_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # --- Confirmation (APPROVED) ---
    approved_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    approver_position: Mapped[str | None] = mapped_column(String(120), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(nullable=True)

    signatures: Mapped[list["Signature"]] = relationship(back_populates="contract")
    audit_logs: Mapped[list["AuditLog"]] = relationship(back_populates="contract")


class Signature(Base, TimestampMixin):
    __tablename__ = "signatures"

    id: Mapped[int] = mapped_column(primary_key=True)
    contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id"), nullable=False)
    signed_by: Mapped[SignerRole] = mapped_column(Enum(SignerRole), nullable=False)
    # base64 (data URL) or file path — canvas signature image
    signature_image: Mapped[str] = mapped_column(Text, nullable=False)
    signed_at: Mapped[datetime | None] = mapped_column(nullable=True)

    contract: Mapped["Contract"] = relationship(back_populates="signatures")


class BusinessSeal(Base, TimestampMixin):
    __tablename__ = "business_seals"

    id: Mapped[int] = mapped_column(primary_key=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id"), unique=True, nullable=False
    )
    # Signature, seal and logo the BO saved in advance (base64/data URL)
    signature_image: Mapped[str | None] = mapped_column(Text, nullable=True)
    seal_image: Mapped[str | None] = mapped_column(Text, nullable=True)
    logo_image: Mapped[str | None] = mapped_column(Text, nullable=True)

    business: Mapped["Business"] = relationship(back_populates="seal")


class AuditLog(Base, TimestampMixin):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(64), nullable=False)  # viewed, signed, confirmed...
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(Text, nullable=True)
    device: Mapped[str | None] = mapped_column(String(120), nullable=True)

    contract: Mapped["Contract"] = relationship(back_populates="audit_logs")


class Tier(Base, TimestampMixin):
    """Subscription tier (Basic / Pro / Max) — admin-managed. Each tier has prices for
    1 month / 3 months / 1 year, and its own feature list. Shown on the owner pricing page."""
    __tablename__ = "tiers"

    id: Mapped[int] = mapped_column(primary_key=True)
    # name / features are the Uzbek (base) version; *_ru / *_en hold translations (fallback to base)
    name: Mapped[str] = mapped_column(String(120), nullable=False)  # Basic / Pro / Max
    name_ru: Mapped[str | None] = mapped_column(String(120), nullable=True)
    name_en: Mapped[str | None] = mapped_column(String(120), nullable=True)
    price_1mo: Mapped[int] = mapped_column(Integer, default=0, nullable=False)  # UZS
    price_3mo: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    price_1yr: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_popular: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    features: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)  # list[str] (uz)
    features_ru: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    features_en: Mapped[list | None] = mapped_column(JSONB, nullable=True)
