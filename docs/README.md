# Partners — Loyiha hujjatlari

**Partners** (avvalgi nomi *Contract Flow*) — shartnomalarni avtomatlashtirilgan boshqarish va elektron imzolash tizimi. Tayyor shablonni ma'lumotlar bilan to'ldiradi, mijoz imzolagan PDF shartnoma yaratadi va QR-kod orqali hujjat haqiqiyligini tekshirish imkonini beradi.

## Hujjatlar mundarijasi

| Fayl | Mazmuni |
|------|---------|
| [01-umumiy-korinish.md](01-umumiy-korinish.md) | Loyiha nima, rollar, asosiy oqim, texnologiyalar |
| [02-arxitektura.md](02-arxitektura.md) | Tizim arxitekturasi, servislar, papka tuzilishi |
| [03-malumotlar-modeli.md](03-malumotlar-modeli.md) | Barcha DB jadvallari, enumlar, migratsiya usuli |
| [04-api-reference.md](04-api-reference.md) | Barcha backend endpointlar (to'liq reference) |
| [05-biznes-oqimlar.md](05-biznes-oqimlar.md) | Shartnoma hayot sikli, shablon tizimi, PDF generatsiya |
| [06-frontend.md](06-frontend.md) | Next.js frontend: routing, komponentlar, i18n, API klient |
| [07-telegram-bot.md](07-telegram-bot.md) | Telegram bot arxitekturasi va oqimlari |
| [08-deploy-cicd.md](08-deploy-cicd.md) | Docker, CI/CD, env o'zgaruvchilar, production |
| [09-xavfsizlik.md](09-xavfsizlik.md) | Auth, shifrlash, tokenlar, xavfsizlik modeli |
| [10-kamchiliklar-takliflar.md](10-kamchiliklar-takliflar.md) | Aniqlangan muammolar, nomuvofiqliklar, keyingi qadamlar |
| [e_imzo/](e_imzo/README.md) | E-IMZO (ERI) integratsiyasi hujjatlari (alohida to'plam) |
| [superpowers/](superpowers/) | Telegram bot dizayn spec va reja (tarixiy) |

## Tezkor ma'lumot

- **Backend:** FastAPI (Python 3.12) + SQLAlchemy 2 + PostgreSQL 16 — `backend/`
- **Frontend:** Next.js 14 (App Router) + Tailwind CSS — `frontend/`
- **Bot:** aiogram 3 (long-polling), alohida konteyner — `backend/app/bot/`
- **PDF:** HTML/docx shablon → LibreOffice headless → PDF + QR + SHA-256 hash
- **Lokal ishga tushirish:** `docker compose up --build` → frontend `:3000`, API `:8000/docs`
- **Default admin:** `admin@contract.flow` / `admin123`
- **Production server:** `31.187.74.228` (frontend `:3232`, backend `:8000`), GitLab CI orqali avtomatik deploy

## Rollar (qisqacha)

| Rol | Platforma | Vazifasi |
|-----|-----------|----------|
| **Admin (Yurist)** | `/admin` | Hamkor profillari, shablon konstruktori, tariflar, monitoring |
| **Owner (Biznes egasi)** | `/app` | Shablon tanlash, mijozga havola yuborish, parol bilan tasdiqlash |
| **Client (Mijoz)** | `/sign/{token}` | Ma'lumot kiritish, o'qish, canvas'da imzolash (login talab qilinmaydi) |
| **Ommaviy** | `/verify/{publicId}` | QR orqali hujjat haqiqiyligini tekshirish |

> Bu hujjatlar 2026-07-05 holatiga ko'ra yozilgan (oxirgi commit: `5380f8d` — shartnoma preview va owner acknowledgment).
