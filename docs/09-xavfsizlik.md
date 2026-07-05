# 09 — Xavfsizlik modeli

## Autentifikatsiya va avtorizatsiya

- **JWT** (HS256, `SECRET_KEY`, muddati 1 kun): payload `{sub: user_id, role, business_id, exp}`. `get_current_user` (deps.py) token'dan userni DB'dan qayta yuklaydi — rol o'zgarishi darhol kuchga kiradi.
- **Parollar**: bcrypt (passlib). ⚠️ Minimal uzunlik atigi 4 belgi.
- **Rol darvozalari**: `require_admin` (403), `require_owner` (403 + business `active` bo'lishi shart — suspend/block qilingan hamkor hech narsa qila olmaydi, login ham).
- **Owner scoping** — har endpoint'da `*.business_id == user.business_id` qo'lda tekshiriladi (`/contracts`, `/templates`, preview, confirm, pdf, revoke).
- **Frontend**: token `localStorage`da rol bo'yicha alohida (`cf_token_admin` / `cf_token_owner`); himoya faqat client-side (Next middleware yo'q) — server tomonda API baribir JWT tekshiradi.

## Mijoz (auth'siz) himoyasi

- **link_token** — `secrets.token_urlsafe(24)`, taxmin qilib bo'lmaydigan havola.
- **access_code** — owner o'rnatadi, `hmac.compare_digest` bilan solishtiriladi (timing hujumidan himoya); kod tekshirilmaguncha faqat sarlavha ko'rinadi.
- **OTP** — telefon tasdiqlash. ⚠️ Muhim kamchiliklar: (1) `submit` endpoint'i OTP tasdiqlanganini **tekshirmaydi** — to'g'ridan-to'g'ri API chaqiruvi OTP'siz imzolay oladi; (2) kod `hash(phone)` dan deterministik — xavfsiz emas; (3) mock rejimda kod javobda qaytadi va `000000` doim o'tadi; (4) in-memory store — restart'da yo'qoladi.

## Ma'lumotlar shifrlash (Fernet, `ENCRYPTION_KEY`)

- `contracts.client_data_encrypted` — mijozning maxfiy ma'lumotlari (pasport va h.k.) DB'da shifrlangan.
- `users.password_enc` — ⚠️ owner parolining **qaytariladigan** shifrlangan nusxasi, admin UI'da ochiq ko'rsatiladi (`/admin/businesses/{id}`). Bu ataylab qilingan biznes qarori, lekin xavfsizlik jihatdan anti-pattern: kalit sizib chiqsa barcha parollar ochiladi.

## Hujjat haqiqiyligi

- **SHA-256**: tasdiqlashda PDF hash'i saqlanadi; har tekshiruvda fayl qayta hashlashtiriladi — fayl o'zgartirilsa "VERIFICATION FAILED (o'zgartirilgan)".
- **verification_code** (4 xonali) PDF/audit'ni ommaviy ochish darvozasi, `hmac.compare_digest`. ⚠️ 10 000 kombinatsiya — rate-limit yo'qligida brute-force qilinadi.
- **QR** ichida `{VERIFY_BASE_URL}/{public_id}` — sahifa holat, kompaniya, imzo mavjudligini ko'rsatadi (kodsiz), PDF/audit kod bilan.

## Kirish nuqtalarini qattiqlashtirish

- **CORS** — faqat `FRONTEND_BASE_URL` (+ debug'da localhost:3000).
- **Prod secret tekshiruvi** — `DEBUG=false`da default `SECRET_KEY`/`ENCRYPTION_KEY` bilan backend ishga tushmaydi.
- **PDF injection himoyasi**: Jinja2 autoescape (qiymatlar HTML bo'lolmaydi); `<img>` faqat base64 data-URL rasm (`_DATA_IMG_RE`) — tashqi URL/script inject qilib bo'lmaydi.
- **Telegram bot**: faqat o'zining kontakti (`contact.user_id == from_user.id`), qo'lda yozilgan raqam qabul qilinmaydi; ID bilish PDF olishga yetmaydi (telefon mosligi shart).

## Audit

Har muhim harakat `audit_logs`ga IP + user-agent bilan yoziladi; ommaviy audit sahifasi verification_code bilan ochiladi (dalil sifatida).

## Ma'lum zaif joylar (xulosalar 10-hujjatda)

1. OTP submit'da majburlanmaydi (eng jiddiy).
2. OTP kodi deterministik (`hash(phone)`).
3. 4 xonali verification_code + rate-limit yo'q.
4. Parol min 4 belgi.
5. `password_enc` — qaytariladigan parol saqlash.
6. HTTPS yo'q (prod ochiq HTTP'da, token/parollar ochiq uzatiladi).
7. Default admin `admin123` — deploy'dan keyin qo'lda almashtirish talab qilinadi.
8. Rate-limiting umuman yo'q (login, OTP, verify).
