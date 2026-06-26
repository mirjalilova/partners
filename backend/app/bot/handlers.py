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
