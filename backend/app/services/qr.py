"""QR code and document hash service."""
import base64
import hashlib
import io

import qrcode


def generate_qr_data_url(text: str) -> str:
    """Generates a QR code for the given text (URL) and returns a data URL (base64 PNG)."""
    qr = qrcode.QRCode(version=1, box_size=8, border=2)
    qr.add_data(text)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def sha256_file(path: str) -> str:
    """SHA-256 hash (hex) for a file."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()
