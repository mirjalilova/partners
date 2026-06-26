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
