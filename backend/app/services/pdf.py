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

# Optional template sections are wrapped in HTML comments (admin "Ixtiyoriy band"):
#   <!--CFOPT:key:Label--> ...content... <!--/CFOPT:key-->
_OPT_START_RE = re.compile(r"<!--CFOPT:([A-Za-z0-9_]+):([^>]*?)-->")


def list_optional_sections(content: str | None) -> list[dict]:
    """The optional sections declared in a template (for the owner's toggles)."""
    return [{"key": m.group(1), "label": (m.group(2) or "").strip()} for m in _OPT_START_RE.finditer(content or "")]


def apply_optional(content: str | None, excluded: list[str] | None) -> str:
    """Remove the optional sections the owner turned off, then strip all CFOPT markers."""
    text = content or ""
    for key in (excluded or []):
        text = re.sub(
            r"<!--CFOPT:" + re.escape(str(key)) + r":[^>]*?-->.*?<!--/CFOPT:" + re.escape(str(key)) + r"-->",
            "", text, flags=re.S,
        )
    # Strip any remaining markers (kept sections render normally)
    return re.sub(r"<!--/?CFOPT:[^>]*?-->", "", text)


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
  /* Professional signature block for the FINAL document (no box): role on top, the
     signature/seal above a solid line, and the full name beneath it. */
  table.cf-sign-clean { display: inline-table; border-collapse: collapse; vertical-align: top; margin: 1pt 0 4pt 8pt; }
  table.cf-sign-clean td { border: none; padding: 0; vertical-align: bottom; }
  .cf-sc-sig { line-height: 0; }
  .cf-sc-simg { height: 32pt; width: auto; max-width: 170pt; vertical-align: bottom; margin-right: 10pt; }
  .cf-sc-seal { height: 46pt; width: auto; vertical-align: bottom; }
  .cf-sc-line { border-top: 1px solid #333; }
  .cf-sc-name { font-size: 10.5pt; color: #1a1a1a; margin-top: 3pt; }
  .cf-sc-hint { font-size: 8.5pt; color: #888; margin-top: 1pt; }
  /* Gov-style authenticity panel (last page) — clean sans-serif, compact, refined */
  .cf-vwrap { margin-top: 22pt; font-family: "Liberation Sans","Arial",sans-serif; }
  .cf-vrule { border: none; border-top: 1px solid #e3e6ec; margin: 0 0 11pt; }
  .cf-vtable { width: 100%; table-layout: fixed; }
  .cf-vtable td { border: none; vertical-align: middle; padding: 0; }
  .cf-vmain { width: 312pt; vertical-align: top; }
  .cf-vtitle { font-family: "Liberation Sans","Arial",sans-serif; font-size: 11.5pt; font-weight: bold; color: #1d4ed8; margin-bottom: 4pt; }
  .cf-vid { font-family: "Liberation Sans","Arial",sans-serif; font-size: 8pt; color: #94a0b3; margin-bottom: 6pt; letter-spacing: .2pt; }
  .cf-vbody { font-family: "Liberation Sans","Arial",sans-serif; font-size: 8.2pt; color: #5b6573; line-height: 1.55; padding-right: 16pt; }
  .cf-vcode-cell { width: 74pt; padding-right: 9pt; }
  .cf-vcode-box { background-color: #eef4ff !important; border: 1px solid #d7e3ff; border-radius: 7pt; padding: 6pt 3pt; text-align: center; }
  .cf-vcode-num { font-family: "Liberation Sans","Arial",sans-serif; font-size: 15pt; font-weight: bold; color: #1d4ed8; letter-spacing: 1pt; white-space: nowrap; }
  .cf-vcode-label { font-family: "Liberation Sans","Arial",sans-serif; font-size: 6.8pt; color: #97a3b6; margin-top: 1pt; }
  .cf-vqr-cell { width: 74pt; text-align: right; }
  .cf-vqr-cell img { width: 70pt; height: 70pt; }
  .cf-vfoot { width: 100%; margin-top: 11pt; }
  .cf-vfoot td { border: none; border-top: 1px solid #eef1f5; padding-top: 7pt; vertical-align: middle; }
  .cf-vfoot-r { text-align: right; }
  /* explicit font on the text itself — LibreOffice table cells don't inherit the div's font */
  .cf-vnote { font-family: "Liberation Sans","Arial",sans-serif; font-size: 7.8pt; color: #94a0b3; }
  .cf-vurl { font-family: "Liberation Sans","Arial",sans-serif; font-size: 7.8pt; font-weight: bold; color: #1d4ed8; }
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


def _signature_zone(name: str, signature: str | None, seal: str | None = None,
                    width_pt: int = 240, height_pt: int = 88, align: str = "left") -> str:
    """A clean, professional signature block (no box): the signature/seal sitting just
    above a solid line, with the full name (F.I.O.) beneath it. No role caption — the
    author writes their own label (e.g. "imzo:") in the document. Honours the alignment
    the author gave the zone in the editor."""
    # Height-controlled (not width) so the signature is a consistent, compact height that
    # sits right next to the author's "imzo:" label, with aspect ratio preserved.
    sig = f'<img class="cf-sc-simg" src="{signature}" alt="signature"/>' if signature and _DATA_IMG_RE.match(signature) else ""
    sl = f'<img class="cf-sc-seal" src="{seal}" alt="seal"/>' if seal and _DATA_IMG_RE.match(seal) else ""
    # When signed, the image defines the height (compact — sits right next to the author's
    # "imzo:" label). When empty (preview), reserve a small blank signing area above the line.
    if sig or sl:
        sig_div = f'<div class="cf-sc-sig">{sig}{sl}</div>'
    else:
        sig_h = max(30, round(height_pt * 0.5))
        sig_div = f'<div class="cf-sc-sig" style="height:{sig_h}pt"></div>'
    name_html = (
        f'<div class="cf-sc-name">{html.escape(name)}</div>' if name
        else '<div class="cf-sc-hint">F.I.O. / imzo</div>'
    )
    table = (
        f'<table class="cf-sign-clean" style="width:{width_pt}pt"><tr><td>'
        f'{sig_div}'
        '<div class="cf-sc-line"></div>'
        f'{name_html}'
        "</td></tr></table>"
    )
    if align in ("right", "center"):
        return f'<div style="text-align:{align}">{table}</div>'
    return table


# Older templates pushed a signature zone to the right with manual &nbsp;/space padding
# (no real text-align), which makes the wide block wrap back to the left in the PDF. Detect
# that padding and convert "  ...imzo: [[CF_SIGN_X]]" into a real right-aligned line.
_PADDED_SIGN_RE = re.compile(
    r"(?:&nbsp;|[ \t]){6,}([^<]*?)(\[\[CF_SIGN_(?:CLIENT|OWNER)(?::\d+x\d+)?\]\])"
)


def _normalize_padded_sign(body: str) -> str:
    return _PADDED_SIGN_RE.sub(
        lambda m: f'<div style="text-align:right">{m.group(1)}{m.group(2)}</div>', body
    )


def _apply_sign_zones(body: str, marker: str, name: str,
                     signature: str | None, seal: str | None = None) -> str:
    """Replace every [[MARKER]], [[MARKER:WxH]] or [[MARKER:WxH:align]] with a sized zone."""
    pattern = re.compile(r"\[\[" + marker + r"(?::(\d+)x(\d+))?(?::(left|right|center))?\]\]")

    def repl(m: "re.Match") -> str:
        w_px = int(m.group(1)) if m.group(1) else 320
        h_px = int(m.group(2)) if m.group(2) else 118
        align = m.group(3) or "left"
        return _signature_zone(name, signature, seal, round(w_px * 0.75), round(h_px * 0.75), align)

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
    body = _normalize_padded_sign(body)
    body = _apply_sign_zones(body, "CF_SIGN_CLIENT", "", None)
    body = _apply_sign_zones(body, "CF_SIGN_OWNER", "", None)
    return body.replace(SIG_MARKER, "")


def _verification_block(v: dict) -> str:
    """Last-page authenticity panel (gov-style): title + note on the left, the document
    code in a bordered badge, the QR on the right, and an official-sources footer."""
    return (
        '<div class="cf-vwrap">'
        '<hr class="cf-vrule"/>'
        '<table class="cf-vtable"><tr>'
        '<td class="cf-vmain">'
        '<div class="cf-vtitle">Hujjatni tekshirish</div>'
        f'<div class="cf-vid">Hujjat ID: {html.escape(v["public_id"])}</div>'
        '<div class="cf-vbody">Mazkur hujjat elektron shaklda yaratilgan va raqamli imzo bilan '
        'tasdiqlangan. Hujjat haqiqiyligini quyidagi havola yoki QR-kod orqali tekshirishingiz mumkin. '
        'Buning uchun QR-kodni skaner qiling yoki hujjat kodini kiriting.</div>'
        '</td>'
        '<td class="cf-vcode-cell">'
        '<div class="cf-vcode-box">'
        f'<div class="cf-vcode-num">{html.escape(v["code"])}</div>'
        '<div class="cf-vcode-label">Hujjat kodi</div>'
        '</div>'
        '</td>'
        f'<td class="cf-vqr-cell">{_safe_img(v["qr"], "QR", 90)}</td>'
        '</tr></table>'
        '<table class="cf-vfoot"><tr>'
        '<td><span class="cf-vnote">Diqqat: hujjat haqiqiyligini faqat rasmiy manbalar orqali tekshiring.</span></td>'
        f'<td class="cf-vfoot-r"><span class="cf-vurl">{html.escape(v["url"])}</span></td>'
        '</tr></table>'
        '</div>'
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
            c.drawCentredString(w / 2, margin + 8, str(i + 1))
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
    filled_body = _normalize_padded_sign(filled_body)
    s = signatures or {}
    filled_body = _apply_sign_zones(filled_body, "CF_SIGN_CLIENT", s.get("client_name", ""), s.get("client_signature"))
    filled_body = _apply_sign_zones(filled_body, "CF_SIGN_OWNER", s.get("owner_name", ""), s.get("owner_signature"), s.get("owner_seal"))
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
