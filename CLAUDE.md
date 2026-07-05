# Partners — Claude Code uchun yo'riqnoma

Shartnomalarni boshqarish va elektron imzolash tizimi (avvalgi nomi "Contract Flow").
**To'liq hujjatlar: `docs/README.md` dan boshlang** — arxitektura, API reference, ma'lumotlar modeli, oqimlar, bot, deploy, xavfsizlik, ma'lum kamchiliklar.

## Tuzilishi

- `backend/` — FastAPI (Python 3.12) + SQLAlchemy 2 + PostgreSQL. Routelar `backend/app/api/`, servislar `backend/app/services/` (pdf.py — eng katta), bot `backend/app/bot/` (aiogram 3, alohida konteyner).
- `frontend/` — Next.js 14 App Router + Tailwind, **tashqi runtime kutubxonasiz** (state/form/HTTP qo'lda). i18n: uz/en/ru, `lib/dict/`.
- Barcha API `/api/v1` ostida. Rollar: admin (yurist), owner (biznes egasi), mijoz (auth'siz, link_token).

## Ishga tushirish / test

```bash
docker compose up --build      # frontend :3000, API :8000/docs, admin: admin@contract.flow/admin123
cd backend && python -m pytest # 3 ta unit test fayli
```

## Muhim konventsiyalar

- **Migratsiya**: Alembic ISHLATILMAYDI. Yangi ustun = modelga qo'shish + `backend/app/main.py::_migrate()` ga idempotent `ADD COLUMN IF NOT EXISTS` qatori.
- **Backend xato matnlari o'zbekcha** va frontend ularni AYNAN matn bo'yicha tarjima qiladi — yangi `HTTPException(detail=...)` qo'shsangiz `frontend/lib/dict/errors.ts` ga ham qo'shing.
- **Shablon markerlari** (HTML content ichida): `{{key}}` (Jinja2), `[[CF_LOGO]]`, `[[CF_SIGN_CLIENT:WxH:align]]`, `[[CF_SIGN_OWNER:...]]`, ixtiyoriy bandlar `<!--CFOPT:key:Label-->...<!--/CFOPT:key-->`. Serializatsiya `frontend/components/RichEditor.tsx`, render `backend/app/services/pdf.py`.
- **Mijoz maxfiy ma'lumotlari** Fernet bilan shifrlanadi (`client_data_encrypted`); telefon `normalize_phone` (oxirgi 9 raqam) bilan `client_phone_norm` ga.
- **Shartnoma oqimi**: `sent → viewed → client_signed → completed` (`owner_confirmed` enum ishlatilmaydi); tasdiqlash owner paroli + `acknowledged=true` talab qiladi.
- Frontend token'lari `localStorage`da rol bo'yicha alohida: `cf_token_admin` / `cf_token_owner`; rol URL'dan aniqlanadi (`/admin*` yoki `/app*`).
- PDF: HTML → LibreOffice (`soffice --headless`) → pypdf/reportlab shtamplar. Konteynerda libreoffice-writer o'rnatilgan.

## Deploy

`main`ga push → GitLab CI → rsync → `31.187.74.228:/root/contract_flow` → `docker-compose.prod.yml` (frontend :3232). `.env.prod` faqat serverda. Bot prod'da YO'Q (faqat dev compose'da).

## Ma'lum tuzoqlar

- OTP `submit`da server tomonda majburlanmaydi; OTP kodi deterministik (`hash(phone)`).
- OTP/bot holatlari in-memory — restart'da yo'qoladi.
- `PUBLIC_API_URL` frontend build'iga bake qilinadi — o'zgarsa qayta build kerak.
- To'liq ro'yxat: `docs/10-kamchiliklar-takliflar.md`.
