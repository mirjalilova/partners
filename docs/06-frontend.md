# 06 — Frontend (Next.js)

## Stek

- `next@14.2.15` (App Router), `react@18.3.1`, `tailwindcss@3.4.6`, `typescript@5.5.3` (strict).
- **Boshqa production dependency YO'Q** — state, formalar, HTTP, UI hammasi qo'lda yozilgan.
- `next.config.js`: `reactStrictMode`, rewrite `/api/:path*` → `API_PROXY_TARGET` (default `http://backend:8000`). ⚠️ Amalda brauzer `NEXT_PUBLIC_API_URL` absolyut URL bilan to'g'ridan-to'g'ri backendga boradi — rewrite zaxira yo'l.
- Font: Google Fonts **Inter**; `<html lang="uz">`.
- Path alias: `@/*` → loyiha ildizi.

## Routing xaritasi

| Route | Fayl | Kim uchun | Guard |
|-------|------|-----------|-------|
| `/`, `/home` | `app/page.tsx`, `app/home/page.tsx` | ommaviy | — (ikkalasi ham `<Landing/>`) |
| `/app/login`, `/app/register` | `app/app/login`, `register` | owner | — |
| `/app` | `app/app/page.tsx` | owner | 401 → `/app/login` (client-side) |
| `/app/profile` | `app/app/profile/page.tsx` | owner | 401 → `/app/login` |
| `/admin/login` | `app/admin/login/page.tsx` | admin | — (register havolasi yo'q) |
| `/admin`, `/admin/profile` | `app/admin/...` | admin | 401 → `/admin/login` |
| `/sign/[token]` | `app/sign/[token]/page.tsx` | mijoz | token + ixtiyoriy kirish kodi |
| `/verify/[publicId]` | `app/verify/[publicId]/page.tsx` | ommaviy | — |
| `/verify/[publicId]/audit` | `.../audit/page.tsx` | ommaviy | `?code=` query |

Auth **butunlay client-side** (middleware yo'q): sahifa mount bo'lganda API chaqiriladi, 401/"Avtorizatsiya"/"faol emas" xatosida login sahifasiga redirect. Dashboard tablari `?tab=` query'dan boshlang'ich holat oladi.

## API klient (`lib/api.ts`)

- `API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"` — prod build'da Dockerfile.prod ARG orqali bake qilinadi.
- **Rol URL'dan aniqlanadi**: `/admin*` → `admin`, `/app*` → `owner`. Admin va owner **alohida sessiyalar**: token `localStorage["cf_token_${role}"]`, business `cf_business_${role}` — bitta brauzerda ikkala rol bilan parallel kirish mumkin.
- `api<T>(path, opts)`: fetch + `Authorization: Bearer`; xatoda backend `detail`ni `Error.message`ga qo'yadi (`.status` biriktiriladi). `opts.auth: false` — auth'siz; `opts.isForm` — FormData.
- Endpoint funksiyalari yo'q — komponentlar `api("/contracts", ...)` deb to'g'ridan-to'g'ri chaqiradi.

## i18n (`lib/i18n.tsx` + `lib/dict/`)

- 3 til: `uz` (default), `en`, `ru`. Tanlov `localStorage.cf_lang`da.
- Lug'at 6 fragmentga bo'lingan: `core` (nav/auth/landing), `admin`, `owner`, `client`, `misc`, `errors` — bitta `DICT`ga spread qilinadi. `t(key)` → tanlangan til → uz → kalitning o'zi.
- **Backend xatolarini tarjima qilish hiylasi**: `errors.ts` kalitlari backend `HTTPException.detail`ning AYNAN o'zbekcha matnlari — `t(e.message)` ishlaydi. Backend'da yangi xato matni qo'shilsa `errors.ts`ga ham qo'shish kerak.
- Tarif kontenti DB ustunlari orqali tarjima qilinadi (`name_ru/name_en`, `features_ru/features_en`).
- ⚠️ Ba'zi matnlar i18n'siz o'zbekcha qotirilgan: `SignaturePad` placeholder, `LoginForm` brend paneli, `Landing` mock kartasi.

## Asosiy komponentlar

| Komponent | Vazifasi |
|-----------|----------|
| `DashboardShell` | Owner+admin layout: qora sidebar (Logo, LangSwitcher, nav, profil, logout tasdiqlash modali), mobil topbar. Yordamchilar: `PageHeader`, `StatCard`, `EmptyState` |
| `TemplateBuilder` | Admin WYSIWYG shablon konstruktori (fullscreen overlay). Maydon palitralari, maxsus maydon yaratish, imzo/logo bloklari, ixtiyoriy band belgilash, .docx/.pdf import, saqlashda nom so'raladigan modal |
| `RichEditor` | contentEditable + `document.execCommand` muharrir. Toolbar: B/I/U/S, H1-3, ro'yxatlar, tekislash, pt shrift o'lchami (LibreOffice PDF'da hurmat qiladi), rang. Serializatsiya: chip→`{{key}}`, zona→`[[CF_SIGN_*:WxH]]` (tekislash aniqlanadi), logo→`[[CF_LOGO]]`, ixtiyoriy blok→`<!--CFOPT-->`. `loadContent` teskarisini qiladi. Paste doim plain-text |
| `SignaturePad` | Canvas 560×220, pointer events, chizish tugagach `onChange(dataURL)` |
| `DocViewer` | Shartnoma HTML'ini qog'oz ko'rinishida render (`dangerouslySetInnerHTML`), fullscreen modal (Esc) |
| `Landing` | Marketing sahifa: hero, 4 feature, 4 qadam, dinamik narxlar (`GET /public/tiers`), rol kartalari, CTA |
| `LoginForm` | Umumiy login (admin+owner). `expectedRole` mos kelmasa xato — rollarni chalkashtirib kirib bo'lmaydi |
| `ProfileView` | Profil tahrirlash + parol almashtirish (ikkala rol uchun umumiy) |
| `StatusBadge` | Status → monoxrom badge (qorayish darajasi = bosqich), `t("client.status.*")` |
| `DateInput` | dd/mm/yyyy ko'rsatadi, ISO saqlaydi |
| `navConfig` | `ADMIN_NAV` (overview/businesses/contracts/tariffs), `OWNER_NAV` (contracts/create/signature/subscription) |

## Sahifa oqimlari

**Owner dashboard** (`/app`): 4 tab —
- *Contracts*: stat kartalar; statusga qarab UI: `sent/viewed` → havolani nusxalash; `client_signed` → ko'rib chiqish modali (preview + acknowledgment katagi + parol → confirm); `completed` → public_id + kod + PDF + tekshiruv havolasi + revoke; `revoked` → qizil xabar.
- *Create*: shablon → owner maydonlari → ixtiyoriy band togglelari → mijoz ism/telefon → **majburiy kirish kodi** → imzo talab toggle → yaratish → nusxalanadigan havola.
- *Signature*: imzo chizish (avto-saqlanadi), muhr va logo yuklash (base64).
- *Subscription*: tariflar, muddat toggle (1/3/12 oy), "tez orada" (to'lov ulanmagan).

**Admin panel** (`/admin`): 4 tab — Overview (stat + oxirgi 5 shartnoma); Businesses (qidiruv/saralash/sahifalash, yaratish, batafsil: status boshqaruvi, **owner ochiq parolini ko'rish**, shablonlar + TemplateBuilder'da tahrirlash, shartnomalar); Contracts (jadval + batafsil modal: timeline, imzo/muhr rasmlari, hash, audit trail); Tariffs (CRUD, uz/ru/en tablar).

**Mijoz** (`/sign/[token]`): kirish kodi darvozasi → form (F.I.O, +998 telefon, viloyat/tuman manzil, shablon maydonlari, rozilik katagi) → OTP (demo'da kod ko'rinadi) → preview + imzo → done (+Telegram bot CTA).

**Tekshiruv** (`/verify/[publicId]`): valid → "HUJJAT HAQIQIY" kartasi; PDF/audit uchun 4 xonali kod kiritiladi (PDF blob sifatida yuklanadi — noto'g'ri kodda chiroyli xato); Telegram deep-link. Invalid → sabab bilan VERIFICATION FAILED.

## Util kutubxonalar

- `lib/uzbekistan.ts` — 14 viloyat/respublika va tumanlari (lotin) — manzil selectlari.
- `lib/fieldLabels.ts` — standart maydon kalitlari → i18n label (shablon yaratilgandagi til qotib qolmasligi uchun).
- `lib/format.ts` — `fmtDate`/`fmtDateTime` (dd/mm/yyyy).
- `lib/clipboard.ts` — `copyText` HTTP uchun textarea fallback bilan.

## Stil

- Tailwind theme: `brand` = sof neytral qora-oq shkala (50–900, DEFAULT `#0f0f0f`), `accent` = och neytral. Monoxrom dizayn; yashil = muvaffaqiyat, qizil = xato (raw palitradan).
- `globals.css`: `.btn*`, `.input`, `.card`, `.badge` klasslari; RichEditor stillari (`.cf-*`); `.doc-page/.doc-content` — PDF `_HTML_HEAD` stiliga ataylab mos (preview PDF bilan bir xil ko'rinsin deb).
