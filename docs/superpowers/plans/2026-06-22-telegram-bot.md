# Telegram Bot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Telegram bot that lets a client verify their phone, see all their contracts with status, and download the PDF of completed ones.

**Architecture:** A separate `bot` docker-compose service built from the same `./backend` image, running an aiogram 3 long-polling bot (no webhook — the deployment has no HTTPS). It shares the Postgres DB and the `/data/storage` volume, reading `Contract` rows and PDF files directly via SQLAlchemy. Contracts bind to a client by a normalized phone column (`client_phone_norm`). The web app shows a `t.me` link after signing and on the verify page.

**Tech Stack:** Python 3 / FastAPI / SQLAlchemy (existing), aiogram 3 (new), pytest (new, dev), Next.js 14 + Tailwind (existing frontend).

## Global Constraints

- aiogram pinned: `aiogram==3.13.1`. Long-polling ONLY — never configure a webhook (no HTTPS in this deployment).
- The bot runs as a SEPARATE compose service from the same `./backend` image; it shares the DB (`DATABASE_URL`) and the `storage:/data/storage` volume.
- If `TELEGRAM_BOT_TOKEN` is empty, the bot logs a warning and exits 0 (no crash loop); the rest of the stack is unaffected.
- Localization: Uzbek (`uz`), Russian (`ru`), English (`en`). Initial language from Telegram `from_user.language_code` (`ru`→ru, `en`→en, else uz). Default fallback is `uz`.
- Identification: verified phone via "Share contact", accepted only if `contact.user_id == message.from_user.id`. A typed Contract ID shows status text only; the PDF is always behind a phone match.
- `Contract.client_phone` is NOT unique. Matching uses a normalized column `client_phone_norm` = last 9 digits of the phone, indexed (non-unique).
- Secrets (`TELEGRAM_BOT_TOKEN`) live only in `.env` (gitignored). Never commit or log the token.
- Project rules: do NOT commit or push without the user's explicit go-ahead; the user tests locally first. Do NOT run `npm run build` in the dev frontend container — type-check with `docker compose exec -T frontend npx tsc --noEmit`.
- Tests run in the backend container: `docker compose exec -T backend python -m pytest tests/ -v` (pytest is added in Task 1).

---

## File Structure

**Backend (new):**
- `backend/app/core/phones.py` — `normalize_phone()` shared helper (pure).
- `backend/app/api/routes_public.py` — `GET /public/config` (bot username for the frontend).
- `backend/app/bot/__init__.py` — package marker.
- `backend/app/bot/texts.py` — uz/ru/en copy, `t()`, per-user language store.
- `backend/app/bot/service.py` — DB queries + status/pdf helpers (pure parts unit-tested).
- `backend/app/bot/handlers.py` — aiogram router (start, contact, text, callbacks, /lang).
- `backend/app/bot/__main__.py` — entrypoint (build bot, start polling; no-op if no token).
- `backend/tests/test_phones.py`, `backend/tests/test_texts.py`, `backend/tests/test_bot_service.py` — unit tests.

**Backend (modified):**
- `backend/app/core/config.py` — add `telegram_bot_token`, `telegram_bot_username`.
- `backend/app/models/models.py` — add `client_phone_norm` column.
- `backend/app/main.py` — `_migrate()` column/index/backfill; register `routes_public`.
- `backend/app/api/routes_contracts.py` — set `client_phone_norm` on create.
- `backend/app/api/routes_client.py` — set `client_phone_norm` on sign submit.
- `backend/requirements.txt` — add `aiogram==3.13.1`, `pytest==8.3.4`.

**Infra (modified):**
- `docker-compose.yml` — new `bot` service; pass bot env vars to `backend` and `bot`.

**Frontend (modified):**
- `frontend/app/sign/[token]/page.tsx` — bot CTA on the "done" step.
- `frontend/app/verify/[publicId]/page.tsx` — bot CTA with deep-link payload.
- `frontend/lib/dict/client.ts`, `frontend/lib/dict/misc.ts` — new copy keys.

---

### Task 1: `normalize_phone` helper + pytest setup

**Files:**
- Create: `backend/app/core/phones.py`
- Create: `backend/tests/__init__.py` (empty), `backend/tests/test_phones.py`
- Modify: `backend/requirements.txt`

**Interfaces:**
- Produces: `normalize_phone(value: str | None) -> str` — returns the last 9 digits of the input, or `""` if fewer than 9 digits.

- [ ] **Step 1: Add pytest to requirements and install it in the running container**

Append to `backend/requirements.txt`:
```
pytest==8.3.4
```
Then install immediately (avoids a full rebuild just to test):
```bash
docker compose exec -T backend pip install pytest==8.3.4
```
Expected: `Successfully installed ... pytest-8.3.4`

- [ ] **Step 2: Write the failing test**

Create `backend/tests/__init__.py` (empty file) and `backend/tests/test_phones.py`:
```python
from app.core.phones import normalize_phone


def test_strips_country_code_and_formatting():
    assert normalize_phone("+998 90 123 45 67") == "901234567"
    assert normalize_phone("998901234567") == "901234567"
    assert normalize_phone("901234567") == "901234567"
    assert normalize_phone("+998-90-123-45-67") == "901234567"


def test_too_short_or_empty_returns_blank():
    assert normalize_phone("12345") == ""
    assert normalize_phone("") == ""
    assert normalize_phone(None) == ""
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `docker compose exec -T backend python -m pytest tests/test_phones.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.core.phones'`

- [ ] **Step 4: Write the minimal implementation**

Create `backend/app/core/phones.py`:
```python
"""Phone normalization shared by the owner form, the sign flow, and the bot."""
import re


def normalize_phone(value: str | None) -> str:
    """Keep digits only and return the last 9 (the Uzbek subscriber number).

    So +998901234567, 998901234567 and 901234567 all reduce to the same key.
    Returns "" when there are fewer than 9 digits (unusable for matching).
    """
    digits = re.sub(r"\D", "", value or "")
    return digits[-9:] if len(digits) >= 9 else ""
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `docker compose exec -T backend python -m pytest tests/test_phones.py -v`
Expected: PASS (2 passed)

- [ ] **Step 6: Commit**

```bash
git add backend/app/core/phones.py backend/tests/__init__.py backend/tests/test_phones.py backend/requirements.txt
git commit -m "feat(bot): add normalize_phone helper + pytest"
```

---

### Task 2: `client_phone_norm` column, migration/backfill, and write-path wiring

**Files:**
- Modify: `backend/app/models/models.py` (Contract class, near `client_phone`)
- Modify: `backend/app/main.py` (`_migrate()` statements list)
- Modify: `backend/app/api/routes_contracts.py` (`create_contract`)
- Modify: `backend/app/api/routes_client.py` (`submit_and_sign`)

**Interfaces:**
- Consumes: `normalize_phone` from Task 1.
- Produces: `Contract.client_phone_norm` (str | None) populated on create and on sign; backfilled for existing rows; indexed for the bot lookup.

- [ ] **Step 1: Add the column to the model**

In `backend/app/models/models.py`, immediately after the `client_phone` line (currently line 99):
```python
    client_phone_norm: Mapped[str | None] = mapped_column(String(9), index=True, nullable=True)
```

- [ ] **Step 2: Add migration + index + backfill**

In `backend/app/main.py`, inside the `_migrate()` statements list (after the existing `contracts` ALTERs near line 81), add:
```python
        "ALTER TABLE contracts ADD COLUMN IF NOT EXISTS client_phone_norm VARCHAR(9)",
        "CREATE INDEX IF NOT EXISTS ix_contracts_client_phone_norm ON contracts (client_phone_norm)",
        "UPDATE contracts SET client_phone_norm = RIGHT(REGEXP_REPLACE(client_phone, '\\D', '', 'g'), 9) "
        "WHERE client_phone IS NOT NULL AND client_phone <> '' AND client_phone_norm IS NULL",
```

- [ ] **Step 3: Set the column on contract creation**

In `backend/app/api/routes_contracts.py`, add the import near the other imports at the top:
```python
from app.core.phones import normalize_phone
```
Then in `create_contract`, in the `Contract(...)` constructor, right after `client_phone=body.client_phone,` (line 46):
```python
        client_phone_norm=normalize_phone(body.client_phone),
```

- [ ] **Step 4: Set the column on sign submit**

In `backend/app/api/routes_client.py`, add near the top imports:
```python
from app.core.phones import normalize_phone
```
Then after `contract.client_phone = body.client_phone` (line 129):
```python
    contract.client_phone_norm = normalize_phone(body.client_phone)
```

- [ ] **Step 5: Verify the migration ran and backfilled**

The backend auto-reloads and runs `_migrate()` on startup. Verify:
```bash
docker compose exec -T db psql -U postgres -d contract_flow -c "\d contracts" | grep client_phone_norm
docker compose exec -T db psql -U postgres -d contract_flow -c "SELECT client_phone, client_phone_norm FROM contracts WHERE client_phone IS NOT NULL LIMIT 5;"
```
Expected: the `client_phone_norm` column exists (varchar(9), indexed) and existing rows show the last 9 digits (e.g. `+998901234567 | 901234567`).

- [ ] **Step 6: Verify the app still imports cleanly**

Run: `docker compose exec -T backend python -c "import app.main; print('ok')"`
Expected: `ok` (no errors)

- [ ] **Step 7: Commit**

```bash
git add backend/app/models/models.py backend/app/main.py backend/app/api/routes_contracts.py backend/app/api/routes_client.py
git commit -m "feat(bot): add indexed client_phone_norm, set on create/sign, backfill"
```

---

### Task 3: Settings + `GET /public/config`

**Files:**
- Modify: `backend/app/core/config.py`
- Create: `backend/app/api/routes_public.py`
- Modify: `backend/app/main.py` (router registration)

**Interfaces:**
- Produces: `settings.telegram_bot_token`, `settings.telegram_bot_username`; HTTP `GET /api/v1/public/config` → `{"bot_username": "<username>"}`.

- [ ] **Step 1: Add settings fields**

In `backend/app/core/config.py`, inside the `Settings` class (after the existing fields, before `get_settings`):
```python
    # Telegram bot (BotFather). Empty -> bot disabled.
    telegram_bot_token: str = ""
    telegram_bot_username: str = ""
```
(pydantic-settings reads `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` from the environment, case-insensitive.)

- [ ] **Step 2: Create the public router**

Create `backend/app/api/routes_public.py`:
```python
"""Public, unauthenticated config the frontend needs (e.g. the bot username)."""
from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/config")
def public_config() -> dict:
    return {"bot_username": settings.telegram_bot_username}
```

- [ ] **Step 3: Register the router**

In `backend/app/main.py`, add the import alongside the other `routes_*` imports, and register it after `routes_verify` (line 118):
```python
from app.api import routes_public  # with the other route imports
...
app.include_router(routes_public.router, prefix=api)
```

- [ ] **Step 4: Set the env vars locally and verify the endpoint**

Ensure `.env` (already created, gitignored) has:
```
TELEGRAM_BOT_USERNAME=ContractFlowUzBot
```
Add the env vars to the `backend` service (done fully in Task 7); for now restart and test:
```bash
docker compose exec -T backend python -c "from app.core.config import settings; print(repr(settings.telegram_bot_username))"
```
Expected: prints the username if the env var is wired, else `''`. Then once Task 7 wires env:
```bash
curl -s http://localhost:8000/api/v1/public/config
```
Expected: `{"bot_username":"ContractFlowUzBot"}` (or `{"bot_username":""}` before env is wired).

- [ ] **Step 5: Commit**

```bash
git add backend/app/core/config.py backend/app/api/routes_public.py backend/app/main.py
git commit -m "feat(bot): public config endpoint + telegram settings"
```

---

### Task 4: Bot copy (`texts.py`) — uz/ru/en + `t()` + language store

**Files:**
- Create: `backend/app/bot/__init__.py` (empty)
- Create: `backend/app/bot/texts.py`
- Create: `backend/tests/test_texts.py`

**Interfaces:**
- Produces:
  - `t(lang: str, key: str) -> str` — localized string, falls back to `uz`.
  - `pick_initial(language_code: str | None) -> str` — `"ru"|"en"|"uz"`.
  - `get_lang(user_id: int) -> str`, `set_lang(user_id: int, lang: str) -> None` — per-user language (in-memory).

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_texts.py`:
```python
from app.bot.texts import t, pick_initial, get_lang, set_lang


def test_translation_and_fallback():
    assert t("ru", "share_button") != t("en", "share_button")
    # unknown language falls back to uz
    assert t("xx", "share_button") == t("uz", "share_button")
    # unknown key never crashes — falls back to the uz value or the key
    assert isinstance(t("uz", "share_button"), str)


def test_pick_initial():
    assert pick_initial("ru") == "ru"
    assert pick_initial("ru-RU") == "ru"
    assert pick_initial("en") == "en"
    assert pick_initial("uz") == "uz"
    assert pick_initial(None) == "uz"
    assert pick_initial("fr") == "uz"


def test_language_store():
    set_lang(42, "ru")
    assert get_lang(42) == "ru"
    # default for unknown user is uz
    assert get_lang(999) == "uz"
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `docker compose exec -T backend python -m pytest tests/test_texts.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.bot'`

- [ ] **Step 3: Write the implementation**

Create `backend/app/bot/__init__.py` (empty), then `backend/app/bot/texts.py`:
```python
"""All bot-facing copy (uz/ru/en) and the per-user language store."""

TEXTS = {
    "uz": {
        "greeting": "Assalomu alaykum! Shartnomalaringizni ko'rish uchun telefon raqamingizni tasdiqlang 👇\n\nTilni o'zgartirish: /lang",
        "share_button": "📱 Raqamni ulashish",
        "choose_lang": "Tilni tanlang:",
        "lang_set": "✅ Til o'zbekchaga o'rnatildi. Endi raqamingizni tasdiqlang 👇",
        "foreign_contact": "Iltimos, faqat O'ZINGIZNING raqamingizni ulashing (pastdagi tugma orqali).",
        "no_contracts": "Bu raqamga biriktirilgan shartnoma topilmadi.",
        "list_header": "Shartnomalaringiz. Birini tanlang:",
        "wait_owner": "⏳ Siz imzolagansiz. Hamkor tasdiqlashini kuting.",
        "not_signed": "✍️ Bu shartnoma hali imzolanmagan.\nImzolash: {url}",
        "revoked": "🚫 Bu shartnoma bekor qilingan.",
        "pdf_missing": "PDF topilmadi. Iltimos, hamkor bilan bog'laning.",
        "cid_not_found": "Bunday Contract ID topilmadi.",
        "verify_first": "Bu hujjatni olish uchun avval raqamingizni tasdiqlang 👇",
        "error": "Xatolik yuz berdi. Keyinroq urinib ko'ring.",
        "status_completed": "Yakunlangan",
        "status_owner_confirmed": "Yakunlangan",
        "status_client_signed": "Tasdiq kutilmoqda",
        "status_sent": "Imzo kutilmoqda",
        "status_viewed": "Imzo kutilmoqda",
        "status_draft": "Imzo kutilmoqda",
        "status_revoked": "Bekor qilingan",
    },
    "ru": {
        "greeting": "Здравствуйте! Чтобы увидеть свои договоры, подтвердите номер телефона 👇\n\nСменить язык: /lang",
        "share_button": "📱 Поделиться номером",
        "choose_lang": "Выберите язык:",
        "lang_set": "✅ Язык переключён на русский. Теперь подтвердите номер 👇",
        "foreign_contact": "Пожалуйста, поделитесь ТОЛЬКО своим номером (через кнопку ниже).",
        "no_contracts": "К этому номеру не привязано ни одного договора.",
        "list_header": "Ваши договоры. Выберите один:",
        "wait_owner": "⏳ Вы подписали. Ожидайте подтверждения партнёром.",
        "not_signed": "✍️ Этот договор ещё не подписан.\nПодписать: {url}",
        "revoked": "🚫 Этот договор аннулирован.",
        "pdf_missing": "PDF не найден. Свяжитесь с партнёром.",
        "cid_not_found": "Такой Contract ID не найден.",
        "verify_first": "Чтобы получить документ, сначала подтвердите номер 👇",
        "error": "Произошла ошибка. Попробуйте позже.",
        "status_completed": "Завершён",
        "status_owner_confirmed": "Завершён",
        "status_client_signed": "Ожидает подтверждения",
        "status_sent": "Ожидает подписи",
        "status_viewed": "Ожидает подписи",
        "status_draft": "Ожидает подписи",
        "status_revoked": "Аннулирован",
    },
    "en": {
        "greeting": "Hello! To see your contracts, confirm your phone number 👇\n\nChange language: /lang",
        "share_button": "📱 Share my number",
        "choose_lang": "Choose a language:",
        "lang_set": "✅ Language set to English. Now confirm your number 👇",
        "foreign_contact": "Please share ONLY your own number (using the button below).",
        "no_contracts": "No contracts are linked to this number.",
        "list_header": "Your contracts. Pick one:",
        "wait_owner": "⏳ You have signed. Waiting for the partner to confirm.",
        "not_signed": "✍️ This contract is not signed yet.\nSign: {url}",
        "revoked": "🚫 This contract has been revoked.",
        "pdf_missing": "PDF not found. Please contact the partner.",
        "cid_not_found": "No such Contract ID.",
        "verify_first": "To get this document, first confirm your number 👇",
        "error": "Something went wrong. Please try again later.",
        "status_completed": "Completed",
        "status_owner_confirmed": "Completed",
        "status_client_signed": "Awaiting confirmation",
        "status_sent": "Awaiting signature",
        "status_viewed": "Awaiting signature",
        "status_draft": "Awaiting signature",
        "status_revoked": "Revoked",
    },
}

_user_lang: dict[int, str] = {}


def t(lang: str, key: str) -> str:
    table = TEXTS.get(lang) or TEXTS["uz"]
    return table.get(key) or TEXTS["uz"].get(key) or key


def pick_initial(language_code: str | None) -> str:
    code = (language_code or "").lower()
    if code.startswith("ru"):
        return "ru"
    if code.startswith("en"):
        return "en"
    return "uz"


def get_lang(user_id: int) -> str:
    return _user_lang.get(user_id, "uz")


def set_lang(user_id: int, lang: str) -> None:
    _user_lang[user_id] = lang if lang in TEXTS else "uz"
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `docker compose exec -T backend python -m pytest tests/test_texts.py -v`
Expected: PASS (3 passed)

- [ ] **Step 5: Commit**

```bash
git add backend/app/bot/__init__.py backend/app/bot/texts.py backend/tests/test_texts.py
git commit -m "feat(bot): uz/ru/en texts, t() and language store"
```

---

### Task 5: Bot data layer (`service.py`)

**Files:**
- Create: `backend/app/bot/service.py`
- Create: `backend/tests/test_bot_service.py`

**Interfaces:**
- Consumes: `normalize_phone` (Task 1), `SessionLocal`, `Contract`.
- Produces:
  - `status_emoji(status: str) -> str`
  - `pdf_ready(status: str, pdf_path: str | None) -> bool`
  - `contracts_for_phone(phone: str) -> list[dict]`
  - `contract_by_public_id(public_id: str) -> dict | None`
  - `contract_by_id(contract_id: int) -> dict | None`
  - Each contract dict: `{id, public_id, status, client_phone_norm, pdf_path, link_token}`.

- [ ] **Step 1: Write the failing test (pure helpers only)**

Create `backend/tests/test_bot_service.py`:
```python
from app.bot import service


def test_status_emoji():
    assert service.status_emoji("completed") == "✅"
    assert service.status_emoji("client_signed") == "⏳"
    assert service.status_emoji("sent") == "✍️"
    assert service.status_emoji("revoked") == "🚫"
    assert service.status_emoji("anything_else") == "•"


def test_pdf_ready():
    assert service.pdf_ready("completed", "/data/storage/contracts/x.pdf") is True
    assert service.pdf_ready("owner_confirmed", "/x.pdf") is True
    assert service.pdf_ready("completed", None) is False
    assert service.pdf_ready("client_signed", "/x.pdf") is False
    assert service.pdf_ready("sent", None) is False
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `docker compose exec -T backend python -m pytest tests/test_bot_service.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.bot.service'`

- [ ] **Step 3: Write the implementation**

Create `backend/app/bot/service.py`:
```python
"""DB access + small mappings for the bot. Sync SQLAlchemy; call via asyncio.to_thread."""
from sqlalchemy import select

from app.core.phones import normalize_phone
from app.db.session import SessionLocal
from app.models.models import Contract

_STATUS_EMOJI = {
    "completed": "✅",
    "owner_confirmed": "✅",
    "client_signed": "⏳",
    "sent": "✍️",
    "viewed": "✍️",
    "draft": "✍️",
    "revoked": "🚫",
}
_PDF_STATUSES = {"completed", "owner_confirmed"}


def status_emoji(status: str) -> str:
    return _STATUS_EMOJI.get(status, "•")


def pdf_ready(status: str, pdf_path: str | None) -> bool:
    return status in _PDF_STATUSES and bool(pdf_path)


def _to_dict(c: Contract) -> dict:
    status = c.status.value if hasattr(c.status, "value") else str(c.status)
    return {
        "id": c.id,
        "public_id": c.public_id,
        "status": status,
        "client_phone_norm": c.client_phone_norm,
        "pdf_path": c.pdf_path,
        "link_token": c.link_token,
    }


def contracts_for_phone(phone: str) -> list[dict]:
    norm = normalize_phone(phone)
    if not norm:
        return []
    with SessionLocal() as db:
        rows = db.scalars(
            select(Contract).where(Contract.client_phone_norm == norm).order_by(Contract.id.desc())
        ).all()
        return [_to_dict(c) for c in rows]


def contract_by_public_id(public_id: str) -> dict | None:
    with SessionLocal() as db:
        c = db.scalar(select(Contract).where(Contract.public_id == public_id))
        return _to_dict(c) if c else None


def contract_by_id(contract_id: int) -> dict | None:
    with SessionLocal() as db:
        c = db.get(Contract, contract_id)
        return _to_dict(c) if c else None
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `docker compose exec -T backend python -m pytest tests/test_bot_service.py -v`
Expected: PASS (2 passed)

- [ ] **Step 5: Commit**

```bash
git add backend/app/bot/service.py backend/tests/test_bot_service.py
git commit -m "feat(bot): data layer — phone lookup, status/pdf helpers"
```

---

### Task 6: Bot handlers + entrypoint (aiogram 3)

**Files:**
- Create: `backend/app/bot/handlers.py`
- Create: `backend/app/bot/__main__.py`

**Interfaces:**
- Consumes: `service` (Task 5), `texts` (Task 4), `settings`, `storage`, `normalize_phone`.
- Produces: `router` (aiogram `Router`) and a runnable `python -m app.bot`.

Note: this task is verified by the manual Telegram checklist in Task 7 (after the container can run it). aiogram is installed in Task 7; do not run the bot until then.

- [ ] **Step 1: Write the handlers**

Create `backend/app/bot/handlers.py`:
```python
"""aiogram 3 handlers: verify phone -> list contracts -> deliver PDF."""
import asyncio
import logging

from aiogram import F, Router
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    CallbackQuery,
    FSInputFile,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
)

from app.bot import service
from app.bot.texts import get_lang, pick_initial, set_lang, t
from app.core.config import settings
from app.core.phones import normalize_phone
from app.services.storage import storage

log = logging.getLogger("contractflow.bot")
router = Router()

# In-memory per-user state (fine for a single-process polling MVP).
_verified_phone: dict[int, str] = {}   # telegram user id -> normalized phone
_pending_pid: dict[int, str] = {}      # telegram user id -> deep-link Contract ID


def _contact_kb(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t(lang, "share_button"), request_contact=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def _lang_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="🇺🇿 O'zbek", callback_data="lang:uz"),
        InlineKeyboardButton(text="🇷🇺 Русский", callback_data="lang:ru"),
        InlineKeyboardButton(text="🇬🇧 English", callback_data="lang:en"),
    ]])


def _list_kb(contracts: list[dict]) -> InlineKeyboardMarkup:
    rows = [[InlineKeyboardButton(
        text=f"{service.status_emoji(c['status'])} {c['public_id'] or c['id']}",
        callback_data=f"c:{c['id']}",
    )] for c in contracts]
    return InlineKeyboardMarkup(inline_keyboard=rows)


@router.message(CommandStart())
async def on_start(message: Message, command: CommandObject) -> None:
    uid = message.from_user.id
    lang = get_lang(uid) if uid in _verified_phone else pick_initial(message.from_user.language_code)
    set_lang(uid, lang)
    if command.args:
        _pending_pid[uid] = command.args.strip()
    await message.answer(t(lang, "greeting"), reply_markup=_contact_kb(lang))


@router.message(Command("lang"))
async def on_lang(message: Message) -> None:
    await message.answer(t(get_lang(message.from_user.id), "choose_lang"), reply_markup=_lang_kb())


@router.callback_query(F.data.startswith("lang:"))
async def on_lang_pick(cb: CallbackQuery) -> None:
    lang = cb.data.split(":", 1)[1]
    set_lang(cb.from_user.id, lang)
    await cb.message.answer(t(lang, "lang_set"), reply_markup=_contact_kb(lang))
    await cb.answer()


@router.message(F.contact)
async def on_contact(message: Message) -> None:
    uid = message.from_user.id
    lang = get_lang(uid)
    # Security: only trust a contact the user shares about THEMSELVES.
    if message.contact.user_id != uid:
        await message.answer(t(lang, "foreign_contact"), reply_markup=_contact_kb(lang))
        return
    phone = message.contact.phone_number
    _verified_phone[uid] = normalize_phone(phone)
    try:
        contracts = await asyncio.to_thread(service.contracts_for_phone, phone)
    except Exception:
        log.exception("contracts_for_phone failed")
        await message.answer(t(lang, "error"))
        return
    if not contracts:
        await message.answer(t(lang, "no_contracts"))
        return
    await message.answer(t(lang, "list_header"), reply_markup=_list_kb(contracts))
    # If they arrived via a deep link, jump straight to that contract (if it's theirs).
    pid = _pending_pid.pop(uid, None)
    if pid:
        match = next((c for c in contracts if c["public_id"] == pid), None)
        if match:
            await _deliver(message, lang, match)


@router.callback_query(F.data.startswith("c:"))
async def on_pick(cb: CallbackQuery) -> None:
    uid = cb.from_user.id
    lang = get_lang(uid)
    contract_id = int(cb.data.split(":", 1)[1])
    try:
        c = await asyncio.to_thread(service.contract_by_id, contract_id)
    except Exception:
        log.exception("contract_by_id failed")
        await cb.message.answer(t(lang, "error"))
        await cb.answer()
        return
    # Security: the contract must belong to the phone this user verified.
    if not c or _verified_phone.get(uid) != c["client_phone_norm"]:
        await cb.message.answer(t(lang, "verify_first"), reply_markup=_contact_kb(lang))
        await cb.answer()
        return
    await _deliver(cb.message, lang, c)
    await cb.answer()


@router.message(F.text)
async def on_text(message: Message) -> None:
    uid = message.from_user.id
    lang = get_lang(uid)
    pid = message.text.strip()
    try:
        c = await asyncio.to_thread(service.contract_by_public_id, pid)
    except Exception:
        log.exception("contract_by_public_id failed")
        await message.answer(t(lang, "error"))
        return
    if not c:
        await message.answer(t(lang, "cid_not_found"))
        return
    # Status text is public-ish; the PDF requires a phone match.
    if service.pdf_ready(c["status"], c["pdf_path"]) and _verified_phone.get(uid) == c["client_phone_norm"]:
        await _deliver(message, lang, c)
    elif service.pdf_ready(c["status"], c["pdf_path"]):
        await message.answer(t(lang, "verify_first"), reply_markup=_contact_kb(lang))
    else:
        await message.answer(f"{service.status_emoji(c['status'])} {pid}\n{t(lang, 'status_' + c['status'])}")


async def _deliver(target: Message, lang: str, c: dict) -> None:
    """Send the PDF if ready, else a status message."""
    status = c["status"]
    if service.pdf_ready(status, c["pdf_path"]) and storage.exists(c["pdf_path"]):
        await target.answer_document(
            FSInputFile(c["pdf_path"], filename=f"{c['public_id'] or c['id']}.pdf"),
            caption=f"{service.status_emoji(status)} {c['public_id'] or c['id']} · {t(lang, 'status_' + status)}",
        )
    elif status == "client_signed":
        await target.answer(t(lang, "wait_owner"))
    elif status in ("sent", "viewed", "draft"):
        url = f"{settings.frontend_base_url}/sign/{c['link_token']}"
        await target.answer(t(lang, "not_signed").format(url=url))
    elif status == "revoked":
        await target.answer(t(lang, "revoked"))
    else:
        await target.answer(t(lang, "pdf_missing"))
```

- [ ] **Step 2: Write the entrypoint**

Create `backend/app/bot/__main__.py`:
```python
"""Run the Telegram bot in long-polling mode: python -m app.bot"""
import asyncio
import logging

from aiogram import Bot, Dispatcher

from app.bot.handlers import router
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("contractflow.bot")


async def main() -> None:
    if not settings.telegram_bot_token:
        log.warning("TELEGRAM_BOT_TOKEN not set — bot disabled.")
        return
    bot = Bot(settings.telegram_bot_token)
    dp = Dispatcher()
    dp.include_router(router)
    log.info("ContractFlow bot started (long-polling)…")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
```

- [ ] **Step 3: Commit (run/verify happens in Task 7)**

```bash
git add backend/app/bot/handlers.py backend/app/bot/__main__.py
git commit -m "feat(bot): aiogram handlers + polling entrypoint"
```

---

### Task 7: aiogram dependency + compose `bot` service + run/verify

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `docker-compose.yml`

**Interfaces:**
- Consumes: everything from Tasks 1–6, plus `.env` (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`).
- Produces: a running `bot` container polling Telegram; `backend` aware of the bot username.

- [ ] **Step 1: Add aiogram to requirements**

Append to `backend/requirements.txt`:
```
aiogram==3.13.1
```

- [ ] **Step 2: Add the bot service and wire env vars**

In `docker-compose.yml`, add bot env vars to the existing `backend` service `environment:` block:
```yaml
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN:-}
      TELEGRAM_BOT_USERNAME: ${TELEGRAM_BOT_USERNAME:-}
```
Then add a new service after `frontend` (before the top-level `volumes:` key):
```yaml
  bot:
    build: ./backend
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgresql+psycopg2://postgres:postgres@db:5432/contract_flow
      STORAGE_DIR: /data/storage
      FRONTEND_BASE_URL: http://localhost:3000
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN:-}
      TELEGRAM_BOT_USERNAME: ${TELEGRAM_BOT_USERNAME:-}
    volumes:
      - ./backend:/app
      - storage:/data/storage
    command: python -m app.bot
```

- [ ] **Step 3: Build and start the bot (installs aiogram)**

```bash
docker compose build bot backend
docker compose up -d backend bot
docker compose logs --tail=20 bot
```
Expected: `ContractFlow bot started (long-polling)…` (if the token is set). If the token is empty, expected: `TELEGRAM_BOT_TOKEN not set — bot disabled.` and the container exits cleanly.

- [ ] **Step 4: Verify /public/config now returns the username**

```bash
curl -s http://localhost:8000/api/v1/public/config
```
Expected: `{"bot_username":"ContractFlowUzBot"}`

- [ ] **Step 5: Manual Telegram checklist** (with a real signed/completed contract bound to your phone)

In Telegram, open `t.me/ContractFlowUzBot` and verify:
1. `/start` → greeting + "📱 Raqamni ulashish" button.
2. Tap share contact → your contracts list appears with status emojis.
3. Tap a ✅ completed one → the PDF file arrives.
4. Tap a ⏳/✍️ one → the correct status / sign-link message (no PDF).
5. `/lang` → switch to Русский → messages switch language.
6. Type a Contract ID you own (e.g. `TE-2206-1-2`) after verifying → PDF (if completed) or status.
7. Type a Contract ID before verifying → status only; PDF asks you to verify first.
8. Forward someone else's contact (not your own) → "share only your own number".
9. Deep link `t.me/ContractFlowUzBot?start=TE-2206-1-2` → after sharing contact, that contract is delivered directly.

- [ ] **Step 6: Run the full unit test suite**

Run: `docker compose exec -T backend python -m pytest tests/ -v`
Expected: all tests pass.

- [ ] **Step 7: Commit**

```bash
git add backend/requirements.txt docker-compose.yml
git commit -m "feat(bot): aiogram dep + compose bot service"
```

---

### Task 8: Frontend — bot link on sign "done" + verify page

**Files:**
- Modify: `frontend/lib/dict/client.ts`, `frontend/lib/dict/misc.ts`
- Modify: `frontend/app/sign/[token]/page.tsx`
- Modify: `frontend/app/verify/[publicId]/page.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/public/config` (Task 3) via the existing `api()` helper; `t()` from i18n.
- Produces: a "📲 Open in Telegram" CTA on the done step and the verify page.

- [ ] **Step 1: Add copy keys**

In `frontend/lib/dict/client.ts`, add inside the dict:
```typescript
  "client.botCta": { uz: "📲 Telegramda kuzating", en: "📲 Track in Telegram", ru: "📲 Следить в Telegram" },
  "client.botHint": { uz: "Botda raqamingizni tasdiqlab, shartnomangizni va PDF'ni olishingiz mumkin.", en: "In the bot, confirm your number to get your contract and the PDF.", ru: "В боте подтвердите номер, чтобы получить договор и PDF." },
```
In `frontend/lib/dict/misc.ts`, add inside the dict:
```typescript
  "verify.botCta": { uz: "📲 Telegram bot orqali olish", en: "📲 Get it via Telegram bot", ru: "📲 Получить через Telegram-бот" },
```

- [ ] **Step 2: Show the bot CTA on the sign "done" step**

In `frontend/app/sign/[token]/page.tsx`, add a state + fetch near the other hooks (after the existing `useEffect` that loads the view):
```tsx
  const [botUsername, setBotUsername] = useState("");
  useEffect(() => {
    api(`/public/config`, { auth: false }).then((c) => setBotUsername(c.bot_username || "")).catch(() => {});
  }, []);
```
Then inside the `step === "done"` card, after the existing `<p>...donePartnerConfirm...</p>`:
```tsx
          {botUsername && (
            <a
              href={`https://t.me/${botUsername}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary mx-auto mt-5 inline-flex"
            >
              {t("client.botCta")}
            </a>
          )}
          {botUsername && <p className="hint mt-2">{t("client.botHint")}</p>}
```

- [ ] **Step 3: Show the bot CTA on the verify page (with deep link)**

In `frontend/app/verify/[publicId]/page.tsx`, add the fetch in the main component (near the existing `useEffect`):
```tsx
  const [botUsername, setBotUsername] = useState("");
  useEffect(() => {
    api(`/public/config`, { auth: false }).then((c) => setBotUsername(c.bot_username || "")).catch(() => {});
  }, []);
```
Then where the verification result/actions render, add (using the page's `publicId` param for the deep-link payload):
```tsx
        {botUsername && (
          <a
            href={`https://t.me/${botUsername}?start=${publicId}`}
            target="_blank"
            rel="noreferrer"
            className="btn-outline mt-3 inline-flex"
          >
            {t("verify.botCta")}
          </a>
        )}
```
(If `publicId` is not already in scope, read it from the page params — it is the route segment `[publicId]`.)

- [ ] **Step 4: Type-check**

Run: `docker compose exec -T frontend npx tsc --noEmit`
Expected: no output (clean). Do NOT run `npm run build`.

- [ ] **Step 5: Manual browser check**

- Complete a sign flow → on the "done" screen the "📲 Telegramda kuzating" button appears and opens `t.me/ContractFlowUzBot`.
- Open `/verify/<publicId>` → the bot button appears and opens the deep link.

- [ ] **Step 6: Commit**

```bash
git add frontend/lib/dict/client.ts frontend/lib/dict/misc.ts frontend/app/sign/[token]/page.tsx frontend/app/verify/[publicId]/page.tsx
git commit -m "feat(bot): show Telegram bot link after signing + on verify page"
```

---

## Self-Review

**Spec coverage:**
- aiogram 3 long-polling separate service → Tasks 6, 7. ✓
- uz/ru/en localization → Task 4 (+ `/lang` in Task 6). ✓
- Verified-phone identification (`contact.user_id == from_user.id`) → Task 6 `on_contact`. ✓
- Contract ID lookup, PDF behind phone match → Task 6 `on_text` + `on_pick` re-check. ✓
- List all contracts with status; PDF for completed → Task 6 `_deliver` + Task 5 `pdf_ready`. ✓
- `normalize_phone` shared helper → Task 1; used in create/sign (Task 2) and bot (Task 5). ✓
- Non-unique indexed `client_phone_norm` + backfill → Task 2. ✓
- `GET /public/config` for bot username → Task 3. ✓
- Sign/verify pages show `t.me` link (+ deep link on verify) → Task 8. ✓
- Token only in `.env`, bot no-op without token → Task 6/7 entrypoint guard. ✓

**Placeholder scan:** No TBD/TODO; every code step contains complete code; commands have expected output. ✓

**Type consistency:** Contract dict shape (`id, public_id, status, client_phone_norm, pdf_path, link_token`) is identical across `service._to_dict`, `handlers`, and tests. `t(lang, key)`, `status_emoji(status)`, `pdf_ready(status, pdf_path)`, `normalize_phone(value)` signatures match between definition and call sites. ✓

**Note on `owner_confirmed`:** in the current flow the owner confirm jumps straight to `completed`, so `owner_confirmed` is effectively unused. It is handled defensively (treated like completed) and harmless.
