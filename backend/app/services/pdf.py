"""Render a contract PDF by filling a template with values.

Two paths:
- .docx template: docxtpl substitutes variables -> LibreOffice (soffice) -> PDF.
- HTML template (manual builder): Jinja2 (autoescaped) substitutes variables,
  signatures/seal and the verification block are appended, then LibreOffice -> PDF.
"""
import html
import re
import subprocess
import tempfile
from pathlib import Path

from docxtpl import DocxTemplate
from jinja2 import Environment, select_autoescape

from app.services.storage import storage

# Jinja env with HTML autoescaping so substituted values can't inject markup.
# The template body's literal HTML (admin-authored) is preserved; only {{ values }} are escaped.
_jinja_env = Environment(autoescape=select_autoescape(["html", "xml"]))

# Only allow base64 image data URLs in <img src=...> to prevent injection.
_DATA_IMG_RE = re.compile(r"^data:image/(png|jpeg|jpg|gif);base64,[A-Za-z0-9+/=\s]+$")

# Where the owner placed the signature block in the template (via the editor's
# "Imzo bloki" palette item). If present, signatures render there; otherwise at the end.
SIG_MARKER = "[[CF_SIGNATURES]]"            # legacy combined (client + owner) block
SIGN_CLIENT_MARKER = "[[CF_SIGN_CLIENT]]"   # client-only signature zone
SIGN_OWNER_MARKER = "[[CF_SIGN_OWNER]]"     # owner-only signature zone
# Where the owner placed the partner logo (via the "Logo bloki" palette item).
LOGO_MARKER = "[[CF_LOGO]]"


def _safe_img(src: str | None, alt: str, width: int) -> str:
    if src and _DATA_IMG_RE.match(src):
        return f'<img src="{src}" alt="{alt}" width="{width}"/>'
    return ""


# A4 official-looking HTML wrapper (split head/tail; body is concatenated, not .format'ed,
# so literal braces in the contract text cannot break rendering).
_HTML_HEAD = """<!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8">
<style>
  /* Only neutralize backgrounds (avoid dark blocks); keep the author's text color/bold/align. */
  * { background-color: transparent !important; }
  @page { size: A4; margin: 2.2cm 2cm; }
  body { font-size: 12pt; line-height: 1.5; color: #111;
         font-family: "Liberation Serif", "Times New Roman", serif; }
  h1 { font-size: 18pt; font-weight: bold; margin: 0 0 6pt; }
  h2 { font-size: 14pt; font-weight: bold; margin: 8pt 0 4pt; }
  h3 { font-size: 12.5pt; font-weight: bold; margin: 6pt 0 3pt; }
  p { margin: 6pt 0; min-height: 1em; }
  b, strong { font-weight: bold; }
  i, em { font-style: italic; }
  u { text-decoration: underline; }
  ul { list-style: disc; margin: 6pt 0 6pt 20pt; }
  ol { list-style: decimal; margin: 6pt 0 6pt 20pt; }
  li { margin: 2pt 0; }
  /* content tables get borders; signature/verify tables don't */
  table.cf-data td, table.cf-data th { border: 1px solid #999; padding: 4pt 6pt; }
  .cf-sign-table { width: 100%; margin-top: 36pt; }
  .cf-sign-table td { width: 50%; text-align: center; vertical-align: top; padding: 0 10pt; border: none; }
  .cf-sig-line { border-top: 1px solid #333; margin-top: 4pt; padding-top: 3pt; font-size: 11pt; }
  /* Individual signature zone — a bordered box showing where/how big the signature is */
  .cf-sign-zone { display: inline-block; width: 250pt; min-height: 86pt; vertical-align: top;
                  border: 1px dashed #9aa0aa; border-radius: 5pt; padding: 6pt 10pt; margin: 6pt 8pt 6pt 0; }
  .cf-sign-role { font-size: 9.5pt; font-weight: bold; color: #555; text-transform: uppercase; }
  .cf-sign-area { min-height: 46pt; text-align: center; padding-top: 2pt; }
  .cf-sign-area img { max-height: 58pt; }
  .cf-sign-name { border-top: 1px solid #333; margin-top: 3pt; padding-top: 3pt; font-size: 10.5pt; }
  .cf-verify-table { width: 100%; margin-top: 26pt; }
  .cf-verify-table td { border: none; vertical-align: middle; padding: 0; }
  .cf-cid { font-size: 13pt; font-weight: bold; }
  .cf-code { font-size: 12pt; letter-spacing: 1px; }
  .cf-note { font-size: 9.5pt; }
</style></head>
<body>"""
_HTML_TAIL = "</body></html>"


def _html_to_pdf(html_path: str, out_dir: str) -> str:
    subprocess.run(
        ["soffice", "--headless", "--convert-to", "pdf", "--outdir", out_dir, html_path],
        check=True,
        capture_output=True,
        timeout=120,
    )
    return str(Path(out_dir) / Path(html_path).with_suffix(".pdf").name)


def _signatures_block(sig: dict) -> str:
    """Append the client and business-owner signature + seal as a 2-column table."""
    def cell(title: str, name: str, signature: str | None, seal: str | None) -> str:
        imgs = _safe_img(signature, "signature", 150) + _safe_img(seal, "seal", 110)
        return (
            f'<td><b>{html.escape(title)}</b><br/><br/>{imgs}'
            f'<div class="cf-sig-line">{html.escape(name)}</div></td>'
        )

    client = cell("Mijoz", sig.get("client_name", ""), sig.get("client_signature"), None)
    owner = cell("Biznes egasi", sig.get("owner_name", ""), sig.get("owner_signature"), sig.get("owner_seal"))
    return f'<table class="cf-sign-table"><tr>{client}{owner}</tr></table>'


def _signature_zone(title: str, name: str, signature: str | None, seal: str | None = None,
                    width_pt: int = 240, height_pt: int = 88) -> str:
    """A single bordered signature zone, sized by the author (the box shows its area)."""
    imgs = _safe_img(signature, "signature", min(width_pt - 30, 160)) + _safe_img(seal, "seal", 90)
    return (
        f'<div class="cf-sign-zone" style="width:{width_pt}pt;min-height:{height_pt}pt">'
        f'<div class="cf-sign-role">{html.escape(title)}</div>'
        f'<div class="cf-sign-area">{imgs}</div>'
        f'<div class="cf-sign-name">{html.escape(name or "")}</div>'
        "</div>"
    )


def _apply_sign_zones(body: str, marker: str, title: str, name: str,
                     signature: str | None, seal: str | None = None) -> str:
    """Replace every [[MARKER]] or [[MARKER:WIDTHxHEIGHT]] (px) with a sized signature zone."""
    pattern = re.compile(r"\[\[" + marker + r"(?::(\d+)x(\d+))?\]\]")

    def repl(m: "re.Match") -> str:
        w_px = int(m.group(1)) if m.group(1) else 320
        h_px = int(m.group(2)) if m.group(2) else 118
        return _signature_zone(title, name, signature, seal, round(w_px * 0.75), round(h_px * 0.75))

    return pattern.sub(repl, body)


def format_iso_dates(d: dict) -> dict:
    """ISO date values (yyyy-mm-dd) -> dd/mm/yyyy for the contract text."""
    out: dict = {}
    for k, v in (d or {}).items():
        if isinstance(v, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
            y, m, day = v.split("-")
            out[k] = f"{day}/{m}/{y}"
        else:
            out[k] = v
    return out


def _logo_block(logo: str | None) -> str:
    """Centered partner logo (data URL)."""
    img = _safe_img(logo, "logo", 170)
    return f'<div style="text-align:center;margin:6pt 0">{img}</div>' if img else ""


def render_filled_html(content_html: str, context: dict, logo: str | None = None) -> str:
    """Substitute variables into the template HTML (for on-screen preview, no signatures/QR)."""
    body = _jinja_env.from_string(content_html).render(**context)
    # Logo renders in the preview; signature zones show as empty boxes so the client sees
    # exactly where the signatures will land.
    body = body.replace(LOGO_MARKER, _logo_block(logo))
    body = _apply_sign_zones(body, "CF_SIGN_CLIENT", "Mijoz imzosi", "", None)
    body = _apply_sign_zones(body, "CF_SIGN_OWNER", "Biznes egasi imzosi", "", None)
    return body.replace(SIG_MARKER, "")


def _verification_block(v: dict) -> str:
    """Last-page authenticity mark — bigger QR + the verification note."""
    return (
        '<hr style="margin-top:22pt"/>'
        '<table class="cf-verify-table"><tr>'
        f'<td style="width:130px">{_safe_img(v["qr"], "QR", 120)}</td>'
        '<td style="padding-left:14pt">'
        f'<div class="cf-cid">Contract ID: {html.escape(v["public_id"])}</div>'
        f'<div class="cf-code">Tasdiqlash kodi: {html.escape(v["code"])}</div>'
        '<div class="cf-note">Ushbu hujjat Contract App tizimida elektron shaklda yaratilgan va '
        'tasdiqlangan. Hujjat haqiqiyligini QR-kodni skaner qilish yoki tasdiqlash kodini kiritish '
        'orqali tekshirishingiz mumkin.</div>'
        f'<div class="cf-note"><b>{html.escape(v["url"])}</b></div>'
        "</td></tr></table>"
    )


def _add_page_footers(pdf_bytes: bytes, qr_data_url: str, public_id: str, code: str) -> bytes:
    """Stamp every page with "N / total"; pages before the last also get a small QR + code
    (the last page already carries the bigger verification block). Best-effort — returns the
    original bytes unchanged on any failure."""
    try:
        import base64
        from io import BytesIO

        from pypdf import PdfReader, PdfWriter
        from reportlab.lib.utils import ImageReader
        from reportlab.pdfgen import canvas as _canvas

        reader = PdfReader(BytesIO(pdf_bytes))
        total = len(reader.pages)
        qr_img = None
        if qr_data_url and "," in qr_data_url:
            qr_img = ImageReader(BytesIO(base64.b64decode(qr_data_url.split(",", 1)[1])))
        writer = PdfWriter()
        for i, page in enumerate(reader.pages):
            w = float(page.mediabox.width)
            h = float(page.mediabox.height)
            buf = BytesIO()
            c = _canvas.Canvas(buf, pagesize=(w, h))
            margin = 22
            is_last = i == total - 1
            if qr_img is not None and not is_last:
                qsz = 32
                c.drawImage(qr_img, w - margin - qsz, margin, qsz, qsz, mask="auto")
                c.setFont("Helvetica", 6)
                c.setFillGray(0.45)
                c.drawRightString(w - margin - qsz - 5, margin + qsz / 2 - 2, f"{public_id} | Kod: {code}")
            c.setFont("Helvetica", 8)
            c.setFillGray(0.45)
            c.drawCentredString(w / 2, margin / 2 + 3, f"{i + 1} / {total}")
            c.save()
            buf.seek(0)
            page.merge_page(PdfReader(buf).pages[0])
            writer.add_page(page)
        out = BytesIO()
        writer.write(out)
        return out.getvalue()
    except Exception:
        return pdf_bytes


def render_html_contract_pdf(
    content_html: str,
    context: dict,
    signatures: dict | None = None,
    verification: dict | None = None,
    logo: str | None = None,
) -> str:
    """Fill the HTML template's {{variables}} with values and render a PDF."""
    filled_body = _jinja_env.from_string(content_html).render(**context)
    # Partner logo where the owner placed it (drop the token if no logo is set).
    filled_body = filled_body.replace(LOGO_MARKER, _logo_block(logo))
    # Individual signature zones (client / owner), placed and sized by the owner.
    s = signatures or {}
    filled_body = _apply_sign_zones(filled_body, "CF_SIGN_CLIENT", "Mijoz imzosi", s.get("client_name", ""), s.get("client_signature"))
    filled_body = _apply_sign_zones(filled_body, "CF_SIGN_OWNER", "Biznes egasi imzosi", s.get("owner_name", ""), s.get("owner_signature"), s.get("owner_seal"))
    has_individual = "[[CF_SIGN_CLIENT" in content_html or "[[CF_SIGN_OWNER" in content_html
    sig_html = _signatures_block(signatures) if signatures else ""
    if SIG_MARKER in filled_body:
        # Owner placed the legacy combined block explicitly — render it there.
        filled_body = filled_body.replace(SIG_MARKER, sig_html)
    elif sig_html and not has_individual:
        # No marker of any kind — keep the old behavior: append the combined block at the end.
        filled_body += sig_html
    if verification:
        filled_body += _verification_block(verification)
    full_html = _HTML_HEAD + filled_body + _HTML_TAIL
    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "contract.html"
        html_path.write_text(full_html, encoding="utf-8")
        pdf_path = _html_to_pdf(str(html_path), tmp)
        pdf_bytes = Path(pdf_path).read_bytes()
        if verification:
            pdf_bytes = _add_page_footers(
                pdf_bytes, verification.get("qr", ""), verification.get("public_id", ""), verification.get("code", "")
            )
        return storage.save_bytes(pdf_bytes, subdir="contracts", suffix=".pdf")


def _docx_to_pdf(docx_path: str, out_dir: str) -> str:
    """.docx -> .pdf via LibreOffice headless."""
    subprocess.run(
        [
            "soffice",
            "--headless",
            "--convert-to",
            "pdf",
            "--outdir",
            out_dir,
            docx_path,
        ],
        check=True,
        capture_output=True,
        timeout=120,
    )
    pdf_name = Path(docx_path).with_suffix(".pdf").name
    return str(Path(out_dir) / pdf_name)


def render_contract_pdf(template_docx_path: str, context: dict) -> str:
    """Substitutes the variables, generates and saves a PDF. Returns the saved path."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)

        # 1. Fill in with docxtpl
        doc = DocxTemplate(template_docx_path)
        doc.render(context)
        filled_docx = tmp_path / "filled.docx"
        doc.save(str(filled_docx))

        # 2. Convert to PDF
        pdf_path = _docx_to_pdf(str(filled_docx), str(tmp_path))

        # 3. Persist permanently
        data = Path(pdf_path).read_bytes()
        return storage.save_bytes(data, subdir="contracts", suffix=".pdf")
