# 05 — Biznes oqimlar

## 1. Shartnoma hayot sikli (to'liq)

### 1.1 Yaratish (Owner)
`POST /contracts` (`routes_contracts.py:32`):
- Shablon owner'ning o'z biznesiga tegishli bo'lishi shart (aks holda 404).
- Owner `filled_by="owner"` o'zgaruvchilarni to'ldiradi, ixtiyoriy: mijoz ismi/telefoni, **kirish kodi** (frontend'da majburiy), imzo talab qilinishi, o'chirilgan ixtiyoriy bandlar.
- Generatsiya: `link_token` (urlsafe 24), `verification_token` (16), `verification_code` (4 xonali, `secrets.randbelow`), `public_id` = `{INITSIAL}-{KKOO}-{business_id}-{seq}` (masalan `ZM-2406-2-5`).
- Status darhol **sent**; audit `contract_created`; javobda `client_url = {FRONTEND_BASE_URL}/sign/{link_token}`.
- Yuborish tizimdan tashqarida (owner havolani o'zi ulashadi — SMS/email yuborish backend'da yo'q).

### 1.2 Mijoz ochadi
`GET /sign/{token}`:
- Kirish kodi o'rnatilgan bo'lsa → `needs_code=true`, faqat shablon sarlavhasi ko'rinadi. `POST /sign/{token}/access {code}` to'g'ri kod bilan ochadi.
- Ochilganda `sent → viewed`, audit `viewed` (IP, user-agent bilan).

### 1.3 Mijoz to'ldiradi va imzolaydi
Frontend ustaxonasi (`app/sign/[token]/page.tsx`) 4 qadam: **form → otp → sign → done**.
- **Form**: F.I.O (uch alohida maydon, kirill ham qabul qilinadi), telefon (+998, 9 raqam), viloyat→tuman kaskadli manzil (`lib/uzbekistan.ts`), shablondagi `filled_by="client"` maydonlar (masalan pasport `^[A-Za-z]{2}\d{7}$`), elektron imzo roziligi katagi.
- **OTP**: `POST .../otp/request` (mock rejimda kod javobda ko'rinadi; `000000` doim o'tadi) → `POST .../otp/verify`. ⚠️ Server `submit`da OTP tekshirilganini majburlamaydi — bu frontend intizomiga tayanadi.
- **Sign**: `POST .../preview` bilan to'ldirilgan hujjat ko'rsatiladi (DocViewer) + SignaturePad canvas (560×220, PNG data URL). Imzo `client_signature_required=false` bo'lsa ixtiyoriy.
- **Submit** (`POST .../submit`): mijoz ma'lumotlari `encrypt_dict` bilan **Fernet shifrlanadi** → `client_data_encrypted`; `client_phone_norm` (oxirgi 9 raqam) saqlanadi; mijoz `Signature` yoziladi; status → **client_signed**; audit `client_signed`.

### 1.4 Owner ko'rib chiqadi va tasdiqlaydi
- `GET /contracts/{id}/preview` — to'liq render (owner + deshifrlangan mijoz ma'lumotlari) — owner o'qiydi.
- `POST /contracts/{id}/confirm {password, acknowledged}` (`routes_contracts.py:118`):
  1. status `client_signed` bo'lishi shart; `acknowledged=true` (o'qib chiqdim katagi) shart.
  2. Owner **o'z hisob paroli** bilan tasdiqlaydi (`verify_password`).
  3. Owner `Signature` yoziladi — rasm oldindan saqlangan `BusinessSeal.signature_image` dan.
  4. PDF konteksti: owner qiymatlari + deshifrlangan mijoz qiymatlari, ISO sanalar `dd/mm/yyyy` ga.
  5. Imzolar bloki: mijoz ismi+imzo, owner ismi+imzo+**muhr**.
  6. Tekshiruv bloki: QR (`{VERIFY_BASE_URL}/{public_id}` URL), public_id, 4 xonali kod.
  7. PDF render (quyida §3) → `pdf_path`, `pdf_sha256 = sha256_file(pdf)`, status → **completed**, `approved_by_id/approver_position/approved_at`; audit `owner_approved`.

### 1.5 Tekshiruv (ommaviy)
`GET /verify/{public_id}`: revoked → invalid; completed emas → invalid; PDF fayli qayta hashlashtirilib `pdf_sha256` bilan solishtiriladi — mos kelmasa **"o'zgartirilgan"** deb invalid. Valid holatda kompaniya nomi, tasdiqlangan sana, mijoz imzosi mavjudligi qaytadi. PDF ko'rish va audit trail 4 xonali kod bilan ochiladi.

### 1.6 Bekor qilish
`POST /contracts/{id}/revoke` → status **revoked**, `revoked_at`; tekshiruv sahifasi VERIFICATION FAILED ko'rsatadi.

## 2. Shablon tizimi

### Konstruktor (asosiy usul)
Admin `TemplateBuilder` (WYSIWYG, `RichEditor` — contentEditable + execCommand) bilan HTML shablon yaratadi:
- **O'zgaruvchi chiplar** → saqlanganda `{{key}}` ga aylanadi. Standart palitralar: owner maydonlari (`service_price`, `prepayment`, `deadline`, `penalty`, `sana`) va mijoz maydonlari (`client_name`, `client_passport`, `client_birthdate`, `client_phone`, `client_address`). Maxsus maydon qo'shsa bo'ladi (mijozniki `client_` prefiksi bilan slug'lanadi).
- **Imzo zonalari** → `[[CF_SIGN_CLIENT:WxH]]` / `[[CF_SIGN_OWNER:WxH]]` (o'lchamini editor'da resize qilib bo'ladi, default 320×118px; tekislash ham aniqlanadi → `:left/right/center`).
- **Logo bloki** → `[[CF_LOGO]]` (owner saqlagan logo shu joyga tushadi).
- **Ixtiyoriy band**: matn belgilanadi → label so'raladi → `<!--CFOPT:key:Label-->...<!--/CFOPT:key-->` bilan o'raladi. Owner shartnoma yaratishda bandlarni yoqib-o'chiradi (`excluded_sections`); `apply_optional()` o'chirilganlarini olib tashlaydi.
- Saqlash: `POST /templates/builder` yoki `PUT /templates/{id}`, `{business_id, title, content, variables}`.

### Import
`POST /templates/import`: .docx → mammoth (qalin paragraf → h2); .pdf → pdfminer layout-tahlili (shrift o'lchamiga qarab h1/h2, qalinlik >55% → strong, markazlashuvni chekkalardan aniqlash, uzilgan qatorlarni qayta ulash, shrift o'lchami 8–30pt oraliqda saqlanadi). Natija — konstruktorda tahrirlanadigan HTML.

### Legacy .docx
`POST /templates` bilan .docx yuklanadi, `{{o'zgaruvchi}}`lar docxtpl orqali avto-aniqlanadi (`docx_parser.extract_variables`): kalit `client_`/`mijoz` bilan boshlansa `filled_by=client`, aks holda `owner`.

## 3. PDF generatsiya (`services/pdf.py`)

1. **Jinja2** (autoescape yoqilgan — qiymatlar HTML inject qila olmaydi) `{{key}}` larni to'ldiradi.
2. `[[CF_LOGO]]` → markazlashgan logo (faqat base64 data-URL rasmlar qabul qilinadi — `_DATA_IMG_RE`).
3. Imzo zonalari almashtiriladi: imzo/muhr rasmi chiziq ustida, ostida F.I.O. Eski shablonlardagi probel-padding bilan o'ngga surilgan zonalar haqiqiy `text-align:right` ga normallashtiriladi.
4. Marker yo'q bo'lsa legacy kombinatsiyalangan imzo jadvali oxiriga qo'shiladi.
5. **Tekshiruv paneli** (oxirgi sahifa, davlat-uslub): sarlavha, Hujjat ID, 4 xonali kod kartochkasi, QR, rasmiy manba eslatmasi.
6. A4 HTML wrapper (Liberation Serif 12pt, 2.2cm/2cm chekkalar) → `soffice --headless --convert-to pdf` (timeout 120s).
7. **Sahifa shtamplari** (pypdf + reportlab, best-effort): har sahifada "N" raqami; oxirgisidan tashqari har sahifada kichik QR + `{public_id} | Kod: {code}`.
8. `storage.save_bytes(...)` → `/data/storage/contracts/{uuid}.pdf`.

Preview rejimi (`render_filled_html`) — imzo zonalari bo'sh joy bilan, QR'siz; owner preview'i va mijoz preview'ida ishlatiladi.

## 4. Hamkor (business) boshqaruvi

- Owner o'zi ro'yxatdan o'tadi (`POST /auth/register`) yoki admin yaratadi (`POST /admin/businesses`).
- Admin statusni boshqaradi: `active` / `suspended` / `blocked` — nofaol status owner loginini (401→403) va barcha owner amallarini (`require_owner`) bloklaydi.
- Admin owner'ning **ochiq parolini ko'ra oladi** (`password_enc` Fernet'dan deshifrlanadi) — ownerga aytib berish uchun.

## 5. Auditlar ro'yxati

| Action | Qachon |
|--------|--------|
| `contract_created` | Owner shartnoma yaratganda |
| `viewed` | Mijoz havolani (kod bilan) ochganda |
| `client_signed` | Mijoz imzolaganda |
| `owner_approved` | Owner tasdiqlaganda |
| `pdf_downloaded` | PDF yuklab olinganda (owner/admin) |
| `contract_revoked` | Bekor qilinganda |
| `qr_verified` | Ommaviy tekshiruv sahifasi ochilganda |

Har yozuvda: IP (`request.client.host`), to'liq user-agent, qisqartirilgan device.
