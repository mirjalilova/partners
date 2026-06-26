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
