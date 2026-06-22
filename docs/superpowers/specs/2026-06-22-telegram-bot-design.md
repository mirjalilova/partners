# Contract Flow — Telegram Bot Design

**Date:** 2026-06-22
**Status:** Approved (pending spec review)

## Purpose

Give clients a self-service channel to retrieve their signed/confirmed contracts as
PDFs, and to see the status of all their contracts, without a web login. After a
client signs on the web (`/sign/{token}`), we show a Telegram bot link. The client
verifies their phone number in the bot and gets a list of their contracts with
statuses; tapping a completed one delivers the PDF.

## Goals

- Client opens the bot, proves their phone number, and sees **all** their contracts
  with status.
- Completed (owner-confirmed) contracts → the bot sends the PDF file.
- Non-completed contracts → the bot shows the status (and the sign link if not yet
  signed).
- A client can never see another person's contracts (privacy by verified phone).
- The bot is optional infrastructure: if no token is configured, the rest of the
  system runs unchanged.

## Non-Goals (YAGNI)

- No owner/admin features in the bot (owners use the web app).
- No push notifications from the bot (MVP is pull-only; the client initiates).
- No payment, no in-bot signing, no document editing.

## Localization (uz / ru / en)

The bot speaks **Uzbek, Russian, and English**, mirroring the web app.

- Initial language is derived from Telegram's `message.from_user.language_code`
  (`ru` → ru, `en` → en, everything else → uz as the default).
- A persistent **language switch** is offered: inline buttons (🇺🇿 / 🇷🇺 / 🇬🇧) on
  `/start` and a `/lang` command. The chosen language is remembered per Telegram user
  for the session (in-memory map keyed by `from_user.id`; acceptable for a polling MVP
  — no DB column needed).
- All user-facing copy lives in `texts.py` as `TEXTS[lang][key]`, with a `t(lang, key)`
  helper that falls back to `uz`. Keys mirror the web's tone (status labels, prompts,
  errors).

## Identification & Privacy (the core decision)

The client identifies by **Telegram-verified phone number**, captured via the native
"Share contact" button. We accept the phone **only if the shared contact is the
sender's own** (`contact.user_id == message.from_user.id`), so a forwarded contact
cannot be used to impersonate someone.

- Primary: `/start` → "Share contact" → verified phone → list all contracts whose
  `client_phone` matches.
- Secondary: the client may type a Contract ID (e.g. `TE-2206-1-2`) to find one
  contract — but downloading its PDF still requires the verified-phone match. Typing
  an ID alone never reveals a PDF belonging to another phone.
- Deep link: `t.me/<bot>?start=<ContractID>` pre-selects that contract; the bot then
  asks the client to verify their phone before sending the PDF.

A manual free-text phone number is **not** accepted (anyone could type any number).

## Contract → Client binding (phone)

A contract is bound to a client by `Contract.client_phone` (already a plaintext
column, separate from the encrypted `client_data`):

- When the **owner creates** the link, the optional client phone they enter is saved
  to `client_phone` (already implemented in `create_contract`).
- When the **client signs**, the signing phone is saved to `client_phone` (already
  implemented in submit). Signing overwrites/sets it to the actual signer's phone.
- All phones are **normalized** before storing and before matching:
  `normalize_phone(s)` keeps digits only and compares the **last 9 digits** (the
  Uzbek subscriber number), so `+998 90 123 45 67`, `998901234567`, and `901234567`
  all match. Implemented once in a shared helper and used by the owner form path, the
  sign path, and the bot lookup.

### Phone uniqueness — intentionally NOT unique

`Contract.client_phone` is **not** a unique column, and must not be: one client (one
phone) legitimately has **many** contracts, and the bot is designed to return all of
them for a verified phone. Concerns and how they're handled:

- **"Two different people, same number"** — impossible in practice (a SIM/number
  belongs to one person). The verified-phone gate means only whoever controls the
  number (and its Telegram account) can retrieve those contracts.
- **Owner typos a wrong number at link creation** — the binding is provisional. When
  the client signs, the **signer's own phone becomes authoritative** (overwrites
  `client_phone`). So the definitive binding always comes from the person who actually
  signed.
- **Performance** — add a **non-unique index** on `client_phone` (via the lightweight
  `_migrate()` `CREATE INDEX IF NOT EXISTS`) so the bot's phone lookup is fast. Index,
  not constraint.

## Architecture

Telegram **webhooks require HTTPS**; the deployment is plain HTTP
(`http://31.187.74.228:3232`). Therefore the bot uses **long-polling**.

- New compose service `bot`, built from the **same** `./backend` image, command
  `python -m app.bot`. It shares the DB (`DATABASE_URL`) and the storage volume
  (`storage:/data/storage`) so it can read `Contract` rows and the PDF files directly
  via SQLAlchemy — no new HTTP API needed.
- Library: **aiogram 3** (async, lightweight, first-class long-polling).
- The bot reuses `app.models`, `app.db.session`, `app.core.config`, and
  `app.services.storage`.
- Guard: `app/bot/__main__.py` exits cleanly with a log line if
  `TELEGRAM_BOT_TOKEN` is unset, so `docker compose up` without a token is a no-op
  for the bot (rest of stack unaffected).

### Module layout (`backend/app/bot/`)

- `__main__.py` — entrypoint: build `Bot`/`Dispatcher`, register handlers, start
  polling. No-op + log if token missing.
- `handlers.py` — `/start` (with optional deep-link payload), the "share contact"
  handler, the Contract-ID text handler, and the "send PDF" callback handler.
- `service.py` — DB queries: `contracts_for_phone(phone)`,
  `contract_by_public_id(pid)`, plus the status→label/emoji mapping. One place, so
  handlers stay thin.
- `texts.py` — `TEXTS[lang][key]` for uz/ru/en plus a `t(lang, key)` helper
  (falls back to uz). Also a per-user language store (`from_user.id → lang`) and a
  `/lang` switch. Keeps all copy and locale logic out of the handlers.

## Conversation flow

```
/start [payload]
  → "Assalomu alaykum! Shartnomalaringizni ko'rish uchun
     raqamingizni tasdiqlang 👇"  [📱 Raqamni ulashish]

(client shares own contact → verified phone)
  → contracts_for_phone(phone):
      0 found  → "Bu raqamga shartnoma topilmadi."
      N found  → list, one inline button per contract:
                 "TE-2206-1-2 · ✅ Yakunlangan"
                 (if deep-link payload matched one, jump straight to it)

(tap a contract)
  → completed:        send PDF document  (caption: Contract ID + ✅ Yakunlangan)
  → owner_confirmed:  (same as completed — PDF exists)
  → client_signed:    "⏳ Hamkor tasdiqlashini kuting."
  → sent / viewed:    "✍️ Hali imzolanmagan. Imzolash: <sign link>"
  → revoked:          "🚫 Bu shartnoma bekor qilingan."

(client types "TE-2206-1-2")
  → if found: show that contract's status; PDF only after phone verification
  → else: "Bunday Contract ID topilmadi."
```

PDF availability is keyed off `pdf_path` existing on disk AND status in
{completed, owner_confirmed}; otherwise show the status message.

## Web integration

- `GET /public/config` (new, no auth) returns `{ "bot_username": "...", ... }` so the
  frontend can build `t.me/<username>` links without hardcoding.
- **Sign page** (`/sign/{token}`) "done" step: add a "📲 Telegramda kuzatib boring"
  button → `t.me/<username>?start=<ContractID>` (uses the contract's `public_id`).
- **Verify page** (`/verify/{publicId}`): show the same bot link.
- The owner can copy the bot link to share with the client (reuse the existing
  copy-link UI pattern).

## Configuration

`.env` (gitignored), consumed by compose variable-substitution:

```
TELEGRAM_BOT_TOKEN=<from BotFather>
TELEGRAM_BOT_USERNAME=ContractFlowUzBot
```

- `app/core/config.py`: add `telegram_bot_token: str = ""` and
  `telegram_bot_username: str = ""`.
- `backend/requirements.txt`: add `aiogram` (v3.x).
- `docker-compose.yml`: new `bot` service + pass the two env vars to `backend`
  (backend needs the username for `/public/config`) and `bot`.

## Error handling

- Missing token → bot process logs and exits 0 (no crash loop); other services run.
- DB/storage errors in a handler → reply "Xatolik yuz berdi, keyinroq urinib
  ko'ring." and log; never leak internals to the user.
- PDF file missing though status says completed → "PDF topilmadi, hamkor bilan
  bog'laning." and log.
- Telegram API hiccups → aiogram's built-in polling retry/backoff.

## Security

- `contact.user_id == message.from_user.id` enforced before trusting a phone.
- PDF is sent only when the requesting (verified) phone matches the contract's
  normalized `client_phone`.
- Typing a Contract ID reveals status text only; the PDF path is always behind the
  phone check.
- Bot token kept in `.env` only; never committed, never logged.
- Low-entropy `verification_code` is NOT used by the bot (the verified phone is the
  gate), so the bot does not weaken that surface.

## Testing

- `normalize_phone` unit tests: `+998901234567`, `998901234567`, `901234567`,
  spaced/dashed variants all reduce to the same 9-digit key; junk input → "".
- `service.contracts_for_phone` returns only matching contracts; `_pdf_available`
  logic for each status.
- Manual local test with the real token (polling): `/start`, share contact, list,
  tap completed → PDF arrives; tap pending → status text; deep-link path; foreign
  contact rejected; unknown Contract ID handled.

## Rollout

1. Add config + `normalize_phone` helper + `/public/config`.
2. Build the bot package; add the compose `bot` service.
3. `docker compose up bot` locally with the token; run the manual checklist.
4. Wire the sign/verify pages to the bot link.
5. Commit only after local verification (per project rule: never commit/push without
   the user's go-ahead).
```
