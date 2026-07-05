# 02 — Arxitektura

## Umumiy sxema

```
                    ┌──────────────────────────────┐
  Brauzer ────────► │  frontend (Next.js :3000)     │
                    │  - Landing, /app, /admin      │
                    │  - /sign/{token}, /verify/..  │
                    └───────────────┬──────────────┘
                                    │ NEXT_PUBLIC_API_URL (to'g'ridan-to'g'ri)
                                    │ yoki /api/* rewrite → backend (zaxira yo'l)
                    ┌───────────────▼──────────────┐
                    │  backend (FastAPI :8000)      │
                    │  /api/v1/* + /health          │
                    │  LibreOffice (soffice) PDF    │
                    └───────┬───────────────┬──────┘
                            │               │
                  ┌─────────▼────┐   ┌──────▼────────┐
                  │ PostgreSQL 16 │   │ storage volume │
                  │ (db :5432)    │   │ /data/storage  │
                  └─────────▲────┘   └──────▲────────┘
                            │               │
                    ┌───────┴───────────────┴──────┐
                    │  bot (python -m app.bot)      │
                    │  aiogram 3 long-polling       │
                    │  DB + PDF fayllarni to'g'ridan │
                    │  to'g'ri o'qiydi (HTTP emas)   │
                    └──────────────────────────────┘
```

To'rt komponent (dev'da 4 konteyner, prod'da 3 — bot yo'q):

1. **frontend** — Next.js 14 App Router. Brauzer API'ga `NEXT_PUBLIC_API_URL` (absolyut URL, build vaqtida bake qilinadi) orqali murojaat qiladi. `next.config.js` dagi `/api/:path*` rewrite (`API_PROXY_TARGET` → `http://backend:8000`) zaxira/legacy yo'l.
2. **backend** — FastAPI, barcha routerlar `/api/v1` prefiksi ostida. Konteyner ichida LibreOffice (`soffice --headless`) PDF konvertatsiya uchun o'rnatilgan.
3. **db** — PostgreSQL 16 (alpine). Jadvallar `Base.metadata.create_all` + `_migrate()` (raw SQL, idempotent) bilan boshqariladi. Alembic requirements'da bor, lekin ishlatilmaydi (migrations papkasi yo'q).
4. **bot** — backend bilan **bir xil image**, faqat buyruq `python -m app.bot`. DB va storage volume'ni backend bilan bo'lishadi — yangi HTTP API yo'q, SQLAlchemy orqali to'g'ridan-to'g'ri o'qiydi. Token bo'sh bo'lsa ogohlantirib chiqib ketadi (crash-loop yo'q).

## Backend papka tuzilishi

```
backend/
├── app/
│   ├── main.py               # FastAPI app, CORS, startup (create_all, _migrate, seed)
│   ├── core/
│   │   ├── config.py         # Pydantic Settings (barcha env o'zgaruvchilar)
│   │   ├── security.py       # bcrypt hash, JWT yaratish/dekodlash
│   │   ├── crypto.py         # Fernet: encrypt/decrypt_dict, encrypt/decrypt_str
│   │   └── phones.py         # normalize_phone — oxirgi 9 raqam
│   ├── db/
│   │   ├── base.py           # DeclarativeBase + TimestampMixin (created_at/updated_at)
│   │   └── session.py        # engine (pool_pre_ping), SessionLocal, get_db
│   ├── models/
│   │   ├── enums.py          # UserRole, TemplateStatus, BusinessStatus, ContractStatus, SignerRole
│   │   └── models.py         # 9 model: Business, User, Category, Template, Contract,
│   │                         #   Signature, BusinessSeal, AuditLog, Tier
│   ├── schemas/schemas.py    # Barcha Pydantic sxemalar
│   ├── api/
│   │   ├── deps.py           # get_current_user, require_admin, require_owner
│   │   ├── routes_auth.py       # /auth — login, register, me, parol
│   │   ├── routes_admin.py      # /admin — businesses, contracts monitoring, tiers
│   │   ├── routes_categories.py # /categories
│   │   ├── routes_templates.py  # /templates — builder, import (.docx/.pdf), CRUD
│   │   ├── routes_contracts.py  # /contracts — yaratish, preview, confirm, revoke, seal
│   │   ├── routes_client.py     # /sign/{token} — mijoz portali (auth'siz)
│   │   ├── routes_verify.py     # /verify/{publicId} — ommaviy tekshiruv
│   │   └── routes_public.py     # /public — config (bot_username), tiers
│   ├── services/
│   │   ├── pdf.py            # PDF dvigatel (eng katta servis, 388 qator) — batafsil: 05-hujjat
│   │   ├── qr.py             # QR data-URL, sha256_file
│   │   ├── storage.py        # LocalStorage (uuid fayl nomlari), S3 uchun abstraksiya
│   │   ├── otp.py            # Mock SMS provider, in-memory OTP store
│   │   ├── audit.py          # log_action(db, contract_id, action, request)
│   │   └── docx_parser.py    # .docx dan {{o'zgaruvchi}}larni avtomatik topish
│   └── bot/
│       ├── __main__.py       # entrypoint (token bo'sh → exit 0)
│       ├── handlers.py       # /start, /lang, kontakt, callback, matn handerlari
│       ├── service.py        # sinxron DB so'rovlar (asyncio.to_thread orqali)
│       └── texts.py          # uz/ru/en matnlar, t(lang,key), til do'koni
└── tests/                    # 3 ta unit test fayli (phones, bot_service, texts)
```

## Frontend papka tuzilishi

```
frontend/
├── app/
│   ├── layout.tsx            # <html lang="uz">, Inter font, LanguageProvider
│   ├── page.tsx, home/       # Landing (ikkalasi bir xil)
│   ├── app/                  # Owner: login, register, page (dashboard), profile
│   ├── admin/                # Admin: login, page (dashboard), profile
│   ├── sign/[token]/         # Mijoz imzolash ustaxonasi (4 qadam)
│   └── verify/[publicId]/    # Ommaviy tekshiruv + audit/ sahifasi
├── components/               # DashboardShell, TemplateBuilder, RichEditor, SignaturePad,
│                             # DocViewer, Landing, LoginForm, ProfileView, StatusBadge, ...
└── lib/
    ├── api.ts                # fetch wrapper, localStorage token (rol bo'yicha alohida)
    ├── i18n.tsx              # LanguageProvider, useI18n, uz/en/ru
    ├── dict/                 # 6 ta lug'at fragmenti (core, admin, owner, client, misc, errors)
    ├── uzbekistan.ts         # 14 viloyat + tumanlar (mijoz manzili uchun)
    ├── fieldLabels.ts        # standart maydon kalitlari → i18n label
    ├── format.ts             # fmtDate, fmtDateTime
    └── clipboard.ts          # copyText (HTTP fallback bilan)
```

## Asosiy dizayn qarorlari

- **Ikki shablon usuli**: asosiy — konstruktorda yaratilgan HTML (`Template.content`, Jinja2 `{{key}}`); legacy — .docx yuklash (`docx_file_path`, docxtpl).
- **Maxsus markerlar** shablon HTML ichida: `[[CF_LOGO]]`, `[[CF_SIGN_CLIENT:WxH:align]]`, `[[CF_SIGN_OWNER:...]]`, legacy `[[CF_SIGNATURES]]`, ixtiyoriy bandlar `<!--CFOPT:key:Label-->...<!--/CFOPT:key-->`.
- **Mijoz ma'lumotlari shifrlanadi**: `client_data_encrypted` (Fernet). Owner parolining nusxasi ham `password_enc` da shifrlangan holda saqlanadi (admin ko'rsatishi uchun).
- **Audit trail** — har bir muhim harakat (`contract_created`, `viewed`, `client_signed`, `owner_approved`, `pdf_downloaded`, `contract_revoked`, `qr_verified`) IP + user-agent bilan `audit_logs` ga yoziladi.
- **Bot alohida jarayon** — webhook emas, long-polling (prod HTTP bo'lgani uchun HTTPS talab qiladigan webhook ishlamaydi).
- **In-memory holatlar**: OTP kodlari (`otp.py`), botdagi tasdiqlangan telefon va til — jarayon qayta ishga tushsa yo'qoladi, ko'p worker bilan ishlamaydi.
- **Storage** — lokal disk (`/data/storage`), uuid fayl nomlari, `LocalStorage` klassi S3 ga o'tish uchun abstraksiya.
