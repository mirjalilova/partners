# 04 — API Reference

Barcha endpointlar `/api/v1` prefiksi ostida (`GET /health` bundan mustasno — u root'da). Swagger: `http://localhost:8000/docs`.

**Auth turlari:**
- 🔓 — auth talab qilinmaydi
- 👤 — istalgan login qilingan foydalanuvchi (JWT Bearer)
- 👑 — faqat admin (`require_admin`)
- 🏢 — faqat owner (`require_owner`; business `active` bo'lishi ham shart)

Xatolik javoblari: `{"detail": "..."}` — detail matnlari **o'zbekcha** va frontend ularni i18n kaliti sifatida tarjima qiladi (`lib/dict/errors.ts`). Yangi xato matni qo'shsangiz, errors.ts ga ham qo'shing.

---

## Auth — `/auth` (`routes_auth.py`)

| Metod | Yo'l | Auth | Tana | Javob | Izoh |
|-------|------|------|------|-------|------|
| POST | `/auth/login` | 🔓 | `{email, password}` | `Token{access_token, role, user_id, business_id}` | Admin+owner. Owner biznesi faol bo'lmasa 403 |
| POST | `/auth/register` | 🔓 | `{business_name, full_name, email, phone, password}` | `Token` | Hamkor o'zi ro'yxatdan o'tadi: business + owner yaratiladi, parol bcrypt + Fernet nusxa, avto-login. Parol min 4 belgi |
| POST | `/auth/login-form` | 🔓 | OAuth2 form | `Token` | Swagger "Authorize" tugmasi uchun (username=email) |
| GET | `/auth/me` | 👤 | — | `UserOut` | |
| PATCH | `/auth/me` | 👤 | `{full_name?, phone?, position?, email?}` | `UserOut` | Email band bo'lsa 400 |
| POST | `/auth/change-password` | 👤 | `{current_password, new_password}` | `{ok:true}` | `password_enc` ham yangilanadi |

JWT payload: `{sub: user_id, role, business_id, exp}` — HS256, muddati 1 kun (`ACCESS_TOKEN_EXPIRE_MINUTES=1440`).

## Admin — `/admin` (`routes_admin.py`, hammasi 👑)

| Metod | Yo'l | Tana | Izoh |
|-------|------|------|------|
| POST | `/admin/businesses` | `BusinessCreate` (business + owner account) | Hamkor + owner user yaratish |
| GET | `/admin/businesses` | — | Barcha hamkorlar (desc) |
| GET | `/admin/businesses/{id}` | — | Batafsil: **deshifrlangan owner paroli**, shablon/shartnoma sonlari |
| PATCH | `/admin/businesses/{id}` | `BusinessUpdate` | Nomi, status (`active/suspended/blocked`), owner ma'lumotlari, yangi parol |
| GET | `/admin/contracts` | — | BARCHA shartnomalar (monitoring) |
| GET | `/admin/contracts/{id}` | — | To'liq: taraflar, deshifrlangan mijoz qiymatlari, ikkala imzo, muhr, hash, audit trail |
| GET | `/admin/tiers` | — | Barcha tariflar (nofaollari ham) |
| POST | `/admin/tiers` | `TierCreate` | |
| PUT | `/admin/tiers/{id}` | `TierUpdate` | |
| DELETE | `/admin/tiers/{id}` | — | |

## Kategoriyalar — `/categories` (`routes_categories.py`)

| Metod | Yo'l | Auth | Izoh |
|-------|------|------|------|
| GET | `/categories` | 👤 | Nom bo'yicha tartiblangan |
| POST | `/categories` | 👑 | Bo'sh/dublikat → 400 |
| DELETE | `/categories/{id}` | 👑 | Shablon ishlatayotgan bo'lsa (nom bo'yicha) → 400 |

## Shablonlar — `/templates` (`routes_templates.py`)

| Metod | Yo'l | Auth | Tana | Izoh |
|-------|------|------|------|------|
| POST | `/templates/import` | 👑 | multipart fayl | .docx (mammoth) yoki .pdf (pdfminer, layout-aware: shrift o'lchamidan h1/h2 aniqlash, qatorlarni qayta ulash) → tahrirlanadigan HTML `{html}` |
| POST | `/templates/builder` | 👑 | `{business_id, title, content, variables}` | Konstruktordan HTML shablon yaratish, status=active |
| PUT | `/templates/{id}` | 👑 | `TemplateUpdate` | title/content/variables tahrirlash |
| POST | `/templates` | 👑 | multipart (business_id, title, category, .docx) | Legacy .docx yuklash, o'zgaruvchilar avto-aniqlanadi (`docx_parser.extract_variables`) |
| PUT | `/templates/{id}/variables` | 👑 | `list[dict]` | O'zgaruvchilarni almashtirish |
| GET | `/templates` | 👤 | — | admin=hammasi, owner=faqat o'z biznesi |
| GET | `/templates/{id}` | 👤 | — | Owner boshqa biznesnikini so'rasa 403 |

## Shartnomalar — `/contracts` (`routes_contracts.py`)

| Metod | Yo'l | Auth | Tana | Izoh |
|-------|------|------|------|------|
| POST | `/contracts` | 🏢 | `{template_id, variable_values, client_name?, client_phone?, access_code?, client_signature_required, excluded_sections}` | Shartnoma yaratish → `{contract_id, link_token, client_url}`. link_token, verification_token, 4 xonali kod, public_id generatsiya; status=sent; audit `contract_created` |
| GET | `/contracts` | 👤 | — | owner=o'z biznesi, admin=hammasi |
| GET | `/contracts/{id}/preview` | 🏢 | — | `{html}` — to'liq render (owner+deshifrlangan mijoz ma'lumotlari, logo, ixtiyoriy bandlar qo'llangan). Tasdiqlashdan oldin o'qish uchun |
| POST | `/contracts/{id}/confirm` | 🏢 | `{password, acknowledged}` | status=client_signed bo'lishi shart; `acknowledged=true` bo'lishi shart (o'qib chiqdim katagi); owner o'z hisob paroli bilan tasdiqlaydi. Owner imzo+muhr qo'shiladi, yakuniy PDF+QR+hash yaratiladi, status=completed, audit `owner_approved` |
| GET | `/contracts/{id}/pdf` | 👤 | — | FileResponse. Owner faqat o'zinikini; audit `pdf_downloaded` |
| POST | `/contracts/{id}/revoke` | 🏢 | — | status=revoked, `revoked_at`; audit `contract_revoked` |
| GET | `/contracts/seal/me` | 🏢 | — | `{signature_image, seal_image, logo_image}` |
| PUT | `/contracts/seal/me` | 🏢 | `{signature_image?, seal_image?, logo_image?}` | Upsert (faqat berilgan maydonlar yangilanadi) |

## Mijoz portali — `/sign/{token}` (`routes_client.py`, hammasi 🔓, link_token orqali)

| Metod | Yo'l | Tana | Izoh |
|-------|------|------|------|
| GET | `/sign/{token}` | — | Havolani ochish. `access_code` o'rnatilgan bo'lsa `needs_code=true` + faqat sarlavha. Aks holda sent→viewed, audit `viewed` |
| POST | `/sign/{token}/access` | `{code}` | Kirish kodini tekshirish (`hmac.compare_digest`), keyin to'liq ko'rinish |
| POST | `/sign/{token}/preview` | `{client_name, client_phone, client_values}` | Mijoz kiritgan ma'lumotlari bilan render `{html}` — nimaga imzo chekayotganini ko'radi |
| POST | `/sign/{token}/otp/request` | `{phone}` | OTP yuborish. Mock rejimda `{sent, mock_code}` — kod javobda qaytadi |
| POST | `/sign/{token}/otp/verify` | `{phone, code}` | `{verified:true}` yoki 400. Mock rejimda `000000` doim o'tadi |
| POST | `/sign/{token}/submit` | `{client_name, client_phone, client_values, signature_image}` | Ma'lumotlar shifrlanadi, mijoz Signature saqlanadi, status=client_signed, audit `client_signed`. Allaqachon imzolangan → 400. ⚠️ Server OTP tasdiqlanganini TEKSHIRMAYDI |

## Ommaviy tekshiruv — `/verify` (`routes_verify.py`, 🔓)

`{public_id:path}` ishlatiladi (ID ichida `/` bo'lishi mumkin); `/audit` va `/pdf` catch-all'dan OLDIN e'lon qilingan.

| Metod | Yo'l | Param | Izoh |
|-------|------|-------|------|
| GET | `/verify/{public_id}` | — | Audit `qr_verified`. revoked → invalid ("bekor qilingan"); completed emas → invalid ("hali tasdiqlanmagan"); fayl qayta hashlashtiriladi, `pdf_sha256` bilan solishtiriladi — mos kelmasa invalid ("o'zgartirilgan"). Valid bo'lsa: kompaniya, approved_at, mijoz imzosi bor-yo'qligi, pdf_url, audit_url |
| GET | `/verify/{public_id}/audit` | `?code=` | Audit trail. 4 xonali verification_code shart (constant-time solishtirish) |
| GET | `/verify/{public_id}/pdf` | `?code=` | Tasdiqlangan PDF. Kod shart |

## Ommaviy konfiguratsiya — `/public` (`routes_public.py`, 🔓)

| Metod | Yo'l | Izoh |
|-------|------|------|
| GET | `/public/config` | `{bot_username}` — Telegram bot CTA uchun |
| GET | `/public/tiers` | Faol tariflar (sort_order bo'yicha) — landing narxlar bo'limi |

## Health

| Metod | Yo'l | Izoh |
|-------|------|------|
| GET | `/health` | `{status:"ok", service:"Partners"}` — `/api/v1` dan TASHQARIDA |
