# 10 — Aniqlangan kamchiliklar va takliflar

Tahlil davomida topilgan nomuvofiqliklar, xavfsizlik zaifliklar va texnik qarzlar. Ustuvorlik bo'yicha guruhlangan.

## 🔴 Xavfsizlik (jiddiy)

1. **OTP submit'da majburlanmaydi** — `POST /sign/{token}/submit` (`routes_client.py:124`) mijoz OTP'ni tasdiqlaganini tekshirmaydi (komment "must have been verified first" deydi, lekin kod yo'q). To'g'ridan-to'g'ri API chaqiruvi bilan OTP'siz imzolash mumkin. *Taklif: verify bosqichida server-side flag/token berish va submit'da talab qilish.*
2. **OTP kodi deterministik** — `abs(hash(phone)) % 900000 + 100000` (`otp.py:31`) — jarayon ichida bir telefon uchun doim bir xil; `hash()` Python'da bashorat qilinishi mumkin. *Taklif: `secrets.randbelow`.*
3. **HTTPS yo'q** — prod ochiq HTTP (`http://31.187.74.228`), JWT/parollar ochiq uzatiladi. *Taklif: Caddy/Nginx + domen (rejada bor).*
4. **Rate-limiting yo'q** — login, OTP, 4 xonali verification_code (10 000 kombinatsiya) brute-force'ga ochiq.
5. **Parol siyosati** — minimal 4 belgi; default admin `admin123` avtomatik seed qilinadi.
6. **`password_enc`** — owner parolining qaytariladigan (Fernet) nusxasi admin'ga ochiq ko'rsatiladi. Biznes talabi bo'lsa ham, kalit sizsa hamma parol ochiladi. *Taklif: bir martalik "parolni tiklash havolasi"ga almashtirish.*

## 🟡 Nomuvofiqliklar / eskirgan hujjatlar

7. **Brending** — repo "Partners"ga o'tgan (`0f012e2`), lekin README sarlavhasi "Contract Flow", DB nomi `contract_flow`, admin emaili `admin@contract.flow`, frontend package nomi `contract-flow-frontend`.
8. **README'da Telegram bot umuman yo'q** — bot to'liq ishlaydi, lekin hujjatlashtirilmagan (bu docs to'plami buni yopadi).
9. **DEPLOY.md yo'li noto'g'ri** — `/opt/contract_flow` deyilgan, CI amalda `/root/contract_flow`ga deploy qiladi (`.gitlab-ci.yml` `DEPLOY_PATH`).
10. **public_id formati** — model kommentida `CT-2026-000123`, amalda `{INITSIAL}-{KKOO}-{bizId}-{seq}` (`routes_contracts.py:70`).
11. **`owner_confirmed` statusi ishlatilmaydi** — oqim `client_signed → completed`; enum qiymati faqat bot emoji/pdf_ready xaritalarida uchraydi.
12. **`BusinessStatus` enum e'lon qilingan, lekin ishlatilmaydi** — `Business.status` oddiy String.

## 🟠 Bot prod'ga chiqmagan

13. `docker-compose.prod.yml`da **bot servisi yo'q**, `.env.prod.example`da `TELEGRAM_BOT_TOKEN`/`TELEGRAM_BOT_USERNAME` yo'q — bot faqat dev'da ishlaydi. *Taklif: prod compose'ga bot servisini qo'shish + env example yangilash.*

## 🟠 Arxitektura qarzlari

14. **In-memory holatlar** — OTP store (`otp.py`), bot tili va tasdiqlangan telefonlar — restart'da yo'qoladi, ko'p worker/replikada ishlamaydi. *Taklif: Redis yoki DB jadval.*
15. **Alembic o'rnatilgan lekin ishlatilmaydi** — sxema `create_all` + raw SQL `_migrate()` bilan. MVP uchun yetarli, lekin murakkablashganda haqiqiy migratsiyalarga o'tish kerak.
16. **Test qamrovi minimal** — faqat 3 unit fayl (phones, bot_service, texts). API routelar, auth, PDF, shartnoma hayot sikli, crypto testlanmagan. Alohida frontend testlari yo'q.
17. **Storage lokal disk** — bitta server; S3 abstraksiyasi (`LocalStorage`) tayyor, implementatsiya yo'q.
18. **Tarif limitlari majburlanmaydi** — "50 shartnoma/oy", "3 shablon" faqat marketing matni; kodda hech qanday cheklov yo'q. To'lov ham ulanmagan.
19. **`API_PROXY_TARGET` rewrite deyarli ishlatilmaydi** — frontend absolyut `NEXT_PUBLIC_API_URL` ishlatadi; ikki mexanizm parallel yashaydi (chalkashlik manbai).
20. **Deprecated API'lar** — FastAPI `@app.on_event("startup")` (lifespan'ga o'tish kerak), frontend `document.execCommand` (RichEditor — ishlaydi, lekin deprecated).

## 🟢 Kichik / UX

21. i18n'siz qotirilgan o'zbekcha matnlar: `SignaturePad` placeholder, `LoginForm` brend paneli, `Landing` mock kartasi, admin user label (`admin@contract.flow` qotirilgan).
22. Backend xato matnlari i18n kaliti sifatida ishlatiladi (`errors.ts` — aynan matn mosligi) — backend matni o'zgarsa tarjima sinadi. *Taklif: xato kodlari (`error_code`) qaytarish.*
23. `/` va `/home` bir xil Landing — bittasi redirect bo'lishi mumkin.
24. Owner imzosi har doim oldindan saqlangan rasmdan — tasdiqlash paytida jonli imzo chizish varianti yo'q (dizayn qarori, lekin bilish muhim).

## Keyingi bosqich rejasi (README'dan)

Real SMS (Eskiz), Click/Payme to'lovlar, AWS S3, push-bildirishnomalar, native mobil, E-IMZO integratsiyasi, AI shartnoma tahlili, HTTPS reverse-proxy.
