# 07 — Telegram bot

Mijoz uchun o'ziga xizmat kanali: Telegram'da telefonini tasdiqlab, o'z shartnomalarining holatini ko'radi va tayyor PDF'larni yuklab oladi — web login talab qilinmaydi.

Dizayn spec: `docs/superpowers/specs/2026-06-22-telegram-bot-design.md`, reja: `docs/superpowers/plans/2026-06-22-telegram-bot.md`.

## Arxitektura

- **aiogram 3.29, long-polling** (webhook emas — prod HTTP'da ishlaydi, webhook HTTPS talab qiladi).
- Backend bilan **bir xil Docker image**, alohida konteyner, buyruq: `python -m app.bot`.
- DB va `storage` volume'ni backend bilan bo'lishadi — Contract qatorlari va PDF fayllarini **SQLAlchemy orqali to'g'ridan-to'g'ri** o'qiydi (yangi HTTP API yo'q). Sinxron DB so'rovlar `asyncio.to_thread` bilan chaqiriladi.
- `TELEGRAM_BOT_TOKEN` bo'sh → ogohlantirish + `exit 0` (crash-loop yo'q, tizimning qolgani o'zgarishsiz).
- ⚠️ **Prod'da yo'q**: `docker-compose.prod.yml`da bot servisi yo'q, `.env.prod.example`da token o'zgaruvchilari yo'q — bot hozircha faqat dev muhitida.

## Fayllar (`backend/app/bot/`)

| Fayl | Vazifasi |
|------|----------|
| `__main__.py` | Entrypoint: token tekshiruvi, Bot + Dispatcher + router, polling |
| `handlers.py` | Barcha handlerlar; in-memory holat: `_verified_phone` (uid→norm telefon), `_pending_pid` (uid→deep-link public_id) |
| `service.py` | DB qatlami: `contracts_for_phone`, `contract_by_public_id`, `contract_by_id`, `status_emoji`, `pdf_ready` |
| `texts.py` | uz/ru/en matnlar, `t(lang,key)` (til→uz→kalit fallback), `pick_initial(language_code)`, per-user til do'koni |

## Identifikatsiya modeli

- **Telefon = shaxs**. Faqat Telegram'ning "kontakt ulashish" tugmasi qabul qilinadi va **`contact.user_id == message.from_user.id`** tekshiriladi — birovning forward qilingan kontakti o'tmaydi. Qo'lda yozilgan telefon raqami hech qachon qabul qilinmaydi.
- Telefon `normalize_phone()` bilan oxirgi 9 raqamga keltiriladi va `contracts.client_phone_norm` (indexli, unique emas) bo'yicha qidiriladi — `+998 90 123 45 67` / `998901234567` / `901234567` bir xil natija beradi.
- Imzolash payتida mijoz kiritgan telefon owner kiritganidan ustun (submit'da `client_phone_norm` yangilanadi).

## Oqimlar

1. **`/start [public_id]`** — salomlashish + kontakt ulashish klaviaturasi. Deep-link `t.me/<bot>?start=<ContractID>` bo'lsa ID eslab qolinadi, tasdiqlashdan keyin avtomatik yetkaziladi.
2. **Kontakt ulashildi** — telefon tasdiqlanadi, shu telefon shartnomalari inline tugmalar bilan ro'yxatlanadi.
3. **`c:{id}` callback** — shartnomaning `client_phone_norm`i tasdiqlangan telefon bilan mos bo'lishi shart, aks holda tasdiqlash so'raladi.
4. **Erkin matn** — Contract ID (public_id) deb qabul qilinadi: topilmasa xabar; PDF tayyor + telefon mos → yetkaziladi; PDF tayyor lekin tasdiqlanmagan → tasdiqlash so'raladi; aks holda faqat lokalizatsiya qilingan **holat matni** (maxfiylik darvozasi: ID bilish PDF olishga yetmaydi).
5. **`/lang`** — uz/ru/en almashtirish (boshlang'ich til `from_user.language_code`dan).

**Yetkazish (`_deliver`)**: `pdf_ready` (status ∈ {completed, owner_confirmed} va `pdf_path` mavjud) → `answer_document(FSInputFile)`; `client_signed` → "owner tasdiqlashini kuting"; `sent/viewed/draft` → "hali imzolanmagan" + imzolash havolasi `{FRONTEND_BASE_URL}/sign/{link_token}`; `revoked` → bekor qilingan xabari; fayl yo'qolgan bo'lsa → "hamkorga murojaat qiling".

## Web integratsiyasi

- `GET /public/config` → `{bot_username}` (auth'siz).
- Imzolash "done" qadami va tekshiruv sahifasida `t.me/<bot>` CTA ko'rsatiladi (verify sahifasi `?start={publicId}` deep-link bilan).

## Cheklovlar

- Til va tasdiqlangan telefon **in-memory** — bot qayta ishga tushsa unutiladi, mijoz qayta kontakt ulashadi.
- Bot faqat o'qiydi — shartnomalarni hech qachon o'zgartirmaydi.
- Xatolarda umumiy xabar + log (ichki tafsilotlar mijozga chiqmaydi).

## Testlar

`backend/tests/`: `test_phones.py` (normalize_phone), `test_bot_service.py` (status_emoji, pdf_ready), `test_texts.py` (t fallback, pick_initial, til do'koni). Ishga tushirish: `cd backend && python -m pytest`.
