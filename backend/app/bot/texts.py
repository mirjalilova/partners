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
