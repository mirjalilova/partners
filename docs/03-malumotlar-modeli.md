# 03 — Ma'lumotlar modeli

Barcha modellar `backend/app/models/models.py` da, `Base + TimestampMixin` dan meros oladi — har jadvalda `created_at`, `updated_at` (timezone'li, server_default `now()`).

## ER munosabatlar

```
Business 1──* User          (users.business_id; admin uchun NULL)
Business 1──* Template
Business 1──1 BusinessSeal
Business 1──* Contract      (contracts.business_id)
Template 1──* Contract
User     1──* Contract      (owner_id, approved_by_id)
Contract 1──* Signature
Contract 1──* AuditLog
Category, Tier — mustaqil jadvallar (FK yo'q)
```

## Jadvallar

### businesses
| Ustun | Turi | Izoh |
|-------|------|------|
| id | PK | |
| name | String(255) | Hamkor nomi |
| status | String(20), default `active` | `active/suspended/blocked` — oddiy matn (PG enum EMAS, migratsiya soddaligi uchun). Faol bo'lmagan holat owner login va amallarini bloklaydi |
| owner_user_id | FK→users, nullable | |

### users
| Ustun | Turi | Izoh |
|-------|------|------|
| id | PK | |
| full_name | String(255) | |
| phone | String(32), unique, nullable | |
| email | String(255), unique, nullable | Login identifikatori |
| password_hash | String(255) | bcrypt |
| password_enc | Text, nullable | ⚠️ Fernet bilan shifrlangan **ochiq parol** — admin ownerga ko'rsatishi uchun |
| role | Enum(UserRole) | `admin` / `owner` |
| position | String(120), nullable | Lavozim (tasdiqlovchida PDF'ga tushadi) |
| business_id | FK→businesses, nullable | Admin uchun NULL |

### categories
`id`, `name` (String(120), unique), `color` (hex, nullable). Shablonlar kategoriyaga **nom** orqali bog'lanadi (FK emas); ishlatilayotgan kategoriya o'chirilmaydi.

### templates
| Ustun | Turi | Izoh |
|-------|------|------|
| id | PK | |
| business_id | FK→businesses | |
| title | String(255) | |
| category | String(120), nullable | Kategoriya NOMI (FK emas) |
| content | Text, nullable | **Asosiy usul** — HTML, `{{variable}}` bilan |
| docx_file_path | String(512), nullable | Legacy .docx yo'li |
| variables | JSONB, default `[]` | `[{key, label, type, filled_by: "owner"\|"client"}]` |
| status | Enum(TemplateStatus), default draft | `draft/active/archived` |
| created_by_id | FK→users | |

### contracts (markaziy jadval)
| Ustun | Turi | Izoh |
|-------|------|------|
| id | PK | |
| template_id / business_id / owner_id | FK | |
| variable_values | JSONB, default `{}` | Owner kiritgan qiymatlar |
| client_name / client_phone | nullable | |
| client_phone_norm | String(9), index | Telefonning oxirgi 9 raqami — bot qidiruvi uchun (unique EMAS: bitta mijozda ko'p shartnoma bo'lishi mumkin) |
| client_data_encrypted | Text, nullable | Mijoz maxfiy ma'lumotlari (pasport va h.k.) — Fernet |
| link_token | String(64), unique, index | Mijoz havolasi tokeni |
| access_code | String(32), nullable | Owner o'rnatgan kirish kodi (havolani ochish uchun) |
| client_signature_required | Boolean, default true | |
| excluded_sections | JSONB, default `[]` | Owner o'chirgan ixtiyoriy band kalitlari |
| pdf_path | String(512), nullable | |
| status | Enum(ContractStatus), default draft | |
| public_id | String(32), unique, index | Contract ID: `{INITSIAL}-{KKOO}-{bizId}-{seq}` |
| verification_token | String(64), unique, nullable | |
| verification_code | String(8), nullable | 4 xonali kod (PDF/audit ochish uchun) |
| pdf_sha256 | String(64), nullable | Yakuniy PDF hash'i |
| version | Integer, default 1 | |
| approved_by_id | FK→users, nullable | |
| approver_position | String(120), nullable | |
| approved_at / revoked_at | DateTime, nullable | |

### signatures
`id`, `contract_id` FK, `signed_by` Enum(SignerRole: `client`/`owner`), `signature_image` Text (base64 data URL), `signed_at` nullable.
⚠️ Owner imzosi yakuniy PDF'da oldindan saqlangan `BusinessSeal.signature_image` dan olinadi — har shartnoma uchun jonli imzo chizilmaydi.

### business_seals
`id`, `business_id` FK unique, `signature_image` / `seal_image` / `logo_image` — hammasi Text (base64 data URL), nullable. Owner oldindan saqlaydi.

### audit_logs
`id`, `contract_id` FK, `action` String(64) (`viewed`, `client_signed`, `owner_approved`, `pdf_downloaded`, `contract_revoked`, `qr_verified`, `contract_created`), `ip`, `user_agent` (to'liq), `device` (UA ning 120 belgigacha qisqartmasi).

### tiers
`id`, `name` (uz asosiy) + `name_ru`/`name_en`, `price_1mo`/`price_3mo`/`price_1yr` (Integer, UZS), `is_popular`, `is_active`, `sort_order`, `features` (JSONB uz) + `features_ru`/`features_en`. Seed: Basic 149k/399k/1490k, Pro 299k/799k/2990k (popular), Max 599k/1599k/5990k.

## Enumlar (`models/enums.py`)

- **UserRole**: `admin`, `owner`
- **TemplateStatus**: `draft`, `active`, `archived`
- **BusinessStatus**: `active`, `suspended`, `blocked` (⚠️ e'lon qilingan, lekin `Business.status` oddiy String sifatida saqlanadi)
- **ContractStatus**: `draft`, `sent`, `viewed`, `client_signed`, `owner_confirmed` (⚠️ ishlatilmaydi), `completed`, `revoked`
- **SignerRole**: `client`, `owner`

## Sxema boshqaruvi (migratsiya)

Alembic o'rnatilgan, lekin **ishlatilmaydi**. Amaldagi usul (`main.py`):

1. `Base.metadata.create_all(engine)` — yo'q jadvallarni yaratadi.
2. `_migrate()` — idempotent raw SQL ro'yxati: `ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...`, index yaratish, `client_phone_norm` backfill, va alohida AUTOCOMMIT ulanishda `ALTER TYPE contractstatus ADD VALUE IF NOT EXISTS 'revoked'`.
3. Seed: admin (`admin@contract.flow`/`admin123`, agar admin yo'q bo'lsa) va 3 tarif (agar tiers bo'sh bo'lsa).

Yangi ustun qo'shganda: modelga qo'shish + `_migrate()` ro'yxatiga `ADD COLUMN IF NOT EXISTS` qatori qo'shish kifoya.
