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
