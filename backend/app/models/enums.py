import enum


class UserRole(str, enum.Enum):
    admin = "admin"          # Yurist — shablon yaratadi, hammasini kuzatadi
    owner = "owner"          # Business Owner — shablon tanlaydi, havola yuboradi, tasdiqlaydi


class TemplateStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    archived = "archived"


class ContractStatus(str, enum.Enum):
    draft = "draft"                   # BO yaratdi, havola hali ochilmagan
    sent = "sent"                     # havola yaratildi/yuborildi
    viewed = "viewed"                 # mijoz havolani ochdi
    client_signed = "client_signed"   # mijoz imzoladi (SIGNED)
    owner_confirmed = "owner_confirmed"  # BO tasdiqladi (imzo+muhr qo'yildi)
    completed = "completed"           # APPROVED — final PDF + hash + QR tayyor (ACTIVE)
    revoked = "revoked"               # bekor qilingan


class SignerRole(str, enum.Enum):
    client = "client"
    owner = "owner"
