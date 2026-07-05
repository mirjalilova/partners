# 01 — Umumiy ko'rinish

## Loyiha nima?

**Partners** — O'zbekiston bozori uchun mo'ljallangan shartnomalarni raqamli boshqarish va elektron imzolash SaaS tizimi (MVP bosqichida). Asosiy g'oya:

1. Yurist (admin) biznes uchun shartnoma **shablonini** yaratadi (WYSIWYG konstruktor yoki .docx/.pdf import).
2. Biznes egasi (owner) shablonni tanlab, shartlarni to'ldiradi va mijozga **maxsus havola** yuboradi.
3. Mijoz havolani ochadi, o'z ma'lumotlarini kiritadi, OTP orqali telefonini tasdiqlaydi va **canvas'da imzo chizadi** (hech qanday login kerak emas).
4. Owner shartnomani o'qib, o'z hisob paroli bilan **tasdiqlaydi** — imzo + muhr + logo qo'shiladi, yakuniy PDF yaratiladi (QR-kod, 4 xonali tekshiruv kodi, SHA-256 hash bilan).
5. Istalgan kishi QR skanerlab `/verify/{publicId}` sahifasida hujjatning **haqiqiyligini** tekshira oladi (hash mosligi, holat, audit trail).
6. Mijoz **Telegram bot** orqali telefonini tasdiqlab, o'z shartnomalarini PDF ko'rinishida olishi mumkin.

## Rollar

| Rol | Kirish | Imkoniyatlar |
|-----|--------|--------------|
| **Admin (Yurist)** | `/admin` — email+parol (JWT) | Hamkor (business) profillari yaratish/boshqarish, shablon konstruktori, kategoriyalar, tarif rejalari (Basic/Pro/Max), barcha shartnomalar monitoringi, hamkorni suspend/block qilish |
| **Owner (Biznes egasi)** | `/app` — email+parol (JWT), o'zi ro'yxatdan o'ta oladi | O'z biznesining shablonlaridan shartnoma yaratish, mijozga havola + kirish kodi berish, ixtiyoriy bandlarni yoqish/o'chirish, imzo/muhr/logo saqlash, shartnomani tasdiqlash yoki bekor qilish |
| **Client (Mijoz)** | `/sign/{token}` — login yo'q | Kirish kodi (agar o'rnatilgan bo'lsa) → ma'lumot kiritish → OTP → preview → canvas imzo |
| **Ommaviy** | `/verify/{publicId}` | Haqiqiylik tekshiruvi; PDF va audit uchun hujjatdagi 4 xonali kod kerak |

## Shartnoma holatlari (lifecycle)

```
draft → sent → viewed → client_signed → completed (→ revoked)
```

- `sent` — shartnoma yaratilganda darhol o'rnatiladi (havola tayyor)
- `viewed` — mijoz havolani ochganda
- `client_signed` — mijoz imzolaganda
- `completed` — owner tasdiqlaganda (yakuniy PDF + hash + QR tayyor)
- `revoked` — owner bekor qilganda (tekshiruv VERIFICATION FAILED qaytaradi)
- ⚠️ `owner_confirmed` enum qiymati mavjud, lekin amalda ishlatilmaydi — oqim `client_signed` dan to'g'ridan-to'g'ri `completed` ga o'tadi (`routes_contracts.py:200`).

## Texnologiyalar

| Qatlam | Texnologiya |
|--------|-------------|
| Backend | FastAPI 0.115, SQLAlchemy 2.0, Pydantic 2, PostgreSQL 16, Python 3.12 |
| Auth | JWT (python-jose, HS256), bcrypt (passlib), Fernet shifrlash (cryptography) |
| PDF | docxtpl (legacy .docx) / Jinja2 HTML → LibreOffice headless → pypdf+reportlab (sahifa raqami, QR shtamp) |
| Import | mammoth (.docx→HTML), pdfminer.six (.pdf→HTML) |
| QR | qrcode[pil] |
| Frontend | Next.js 14.2 (App Router), React 18.3, Tailwind CSS 3.4, TypeScript 5.5 — tashqi kutubxonasiz (state/form/HTTP hammasi qo'lda) |
| Bot | aiogram 3.29, long-polling |
| Infra | Docker Compose, GitLab CI/CD (SSH+rsync deploy), lokal disk storage (S3 keyinroq) |

## Identifikatorlar

- **public_id** (Contract ID): `{INITSIALLAR}-{KKOO}-{business_id}-{tartib}`, masalan `ZM-2406-2-5`. Initsiallar — owner ismining birinchi ikki so'zining bosh harflari; KKOO — yaratilgan kun-oy (UTC). ⚠️ Model kommentidagi `CT-2026-000123` formati eskirgan — amaldagi kod boshqacha (`routes_contracts.py:60-70`).
- **link_token** — mijoz havolasi uchun (`secrets.token_urlsafe(24)`, unique index).
- **verification_code** — hujjatda chop etiladigan 4 xonali kod; ommaviy PDF/audit shu kod bilan ochiladi.
- **pdf_sha256** — yakuniy PDF hash'i; tekshiruvda fayl qayta hashlashtirilib solishtiriladi.

## Tarifllar (Basic / Pro / Max)

Startup'da 3 ta tarif seed qilinadi (UZS, 1 oy / 3 oy / 1 yil narxlari, uz/ru/en tarjimalari). Admin `/admin/tiers` orqali CRUD qiladi, landing va owner kabinetida ko'rsatiladi. ⚠️ Hozircha faqat marketing — hech qanday limit majburlash (enforcement) yo'q, to'lov ulanmagan («tez orada»).

## MVP dan tashqarida (keyingi bosqich)

Haqiqiy SMS (Eskiz), Click/Payme to'lovlar, AWS S3, push-bildirishnomalar, native mobil ilova, E-IMZO, AI shartnoma tahlili, HTTPS reverse-proxy.
