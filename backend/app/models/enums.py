import enum


class UserRole(str, enum.Enum):
    admin = "admin"          # Lawyer — creates templates, monitors everything
    owner = "owner"          # Business Owner — selects a template, sends a link, confirms


class TemplateStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    archived = "archived"


class BusinessStatus(str, enum.Enum):
    active = "active"        # can log in and operate
    suspended = "suspended"  # blocked from login + operations
    blocked = "blocked"      # blocked from login + operations


class ContractStatus(str, enum.Enum):
    draft = "draft"                   # BO created it, link not yet opened
    sent = "sent"                     # link created/sent
    viewed = "viewed"                 # client opened the link
    client_signed = "client_signed"   # client signed (SIGNED)
    owner_confirmed = "owner_confirmed"  # BO confirmed (signature+seal applied)
    completed = "completed"           # APPROVED — final PDF + hash + QR ready (ACTIVE)
    revoked = "revoked"               # revoked


class SignerRole(str, enum.Enum):
    client = "client"
    owner = "owner"
