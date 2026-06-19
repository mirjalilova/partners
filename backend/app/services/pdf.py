"""Shablon (.docx) ni qiymatlar bilan to'ldirib PDF yaratish.

Oqim: docxtpl bilan o'zgaruvchilarni joylashtiramiz -> to'ldirilgan .docx ->
HTML emas, balki LibreOffice (soffice) orqali PDF'ga aylantiramiz.

Imzolar va muhr PDF'ga rasm sifatida qo'shiladi (oddiy MVP usuli:
shablon ichida {{client_signature}} / {{owner_signature}} / {{owner_seal}}
InlineImage sifatida joylashtiriladi).
"""
import subprocess
import tempfile
from pathlib import Path

from docxtpl import DocxTemplate
from jinja2 import Template as JinjaTemplate

from app.services.storage import storage

# A4, rasmiy ko'rinish uchun HTML qobiq
_HTML_WRAPPER = """<!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8">
<style>
  @page {{ size: A4; margin: 2.2cm 2cm; }}
  body {{ font-family: "Liberation Serif", "Times New Roman", serif; font-size: 12pt;
          line-height: 1.5; color: #111; }}
  h1 {{ font-size: 18pt; text-align: center; margin-bottom: 4pt; }}
  h2 {{ font-size: 14pt; }}
  p {{ margin: 6pt 0; }}
  table {{ border-collapse: collapse; width: 100%; }}
  td, th {{ border: 1px solid #999; padding: 4pt 6pt; }}
  .cf-sign-row {{ display: flex; justify-content: space-between; margin-top: 40pt; }}
  .cf-sign-box {{ width: 45%; text-align: center; }}
  .cf-sign-box img {{ max-height: 90px; max-width: 100%; }}
  .cf-verify {{ margin-top: 36pt; border-top: 1.5px solid #1e2e49; padding-top: 10pt;
                display: flex; align-items: center; gap: 14pt; }}
  .cf-verify img {{ width: 96px; height: 96px; }}
  .cf-verify .meta {{ font-size: 10pt; color: #333; }}
  .cf-verify .cid {{ font-size: 13pt; font-weight: bold; color: #1e2e49; }}
  .cf-verify .code {{ font-size: 12pt; letter-spacing: 2px; }}
</style></head>
<body>{body}</body></html>
"""


def _html_to_pdf(html_path: str, out_dir: str) -> str:
    subprocess.run(
        ["soffice", "--headless", "--convert-to", "pdf", "--outdir", out_dir, html_path],
        check=True,
        capture_output=True,
        timeout=120,
    )
    return str(Path(out_dir) / Path(html_path).with_suffix(".pdf").name)


def _signatures_block(sig: dict) -> str:
    """Mijoz va biznes egasi imzo+muhrini hujjat oxiriga qo'shadi."""
    def box(title: str, name: str, signature: str | None, seal: str | None) -> str:
        imgs = ""
        if signature:
            imgs += f'<img src="{signature}" alt="imzo"/>'
        if seal:
            imgs += f'<img src="{seal}" alt="muhr"/>'
        return (
            f'<div class="cf-sign-box"><b>{title}</b><div>{imgs}</div>'
            f'<div style="border-top:1px solid #333;margin-top:6pt;padding-top:4pt">{name}</div></div>'
        )

    client = box("Mijoz", sig.get("client_name", ""), sig.get("client_signature"), None)
    owner = box("Biznes egasi", sig.get("owner_name", ""), sig.get("owner_signature"), sig.get("owner_seal"))
    return f'<div class="cf-sign-row">{client}{owner}</div>'


def _verification_block(v: dict) -> str:
    """QR + Contract ID + Verification Code — hujjat haqiqiyligi belgisi."""
    return (
        '<div class="cf-verify">'
        f'<img src="{v["qr"]}" alt="QR"/>'
        '<div class="meta">'
        f'<div class="cid">Contract ID: {v["public_id"]}</div>'
        f'<div class="code">Verification Code: {v["code"]}</div>'
        f'<div>Mazkur hujjat haqiqiyligini QR kod yoki Verification Code orqali '
        f'<b>{v["url"]}</b> manzilida tekshirish mumkin.</div>'
        "</div></div>"
    )


def render_html_contract_pdf(
    content_html: str, context: dict, signatures: dict | None = None, verification: dict | None = None
) -> str:
    """HTML shablon matnini {{o'zgaruvchi}} qiymatlari bilan to'ldirib PDF yaratadi."""
    filled_body = JinjaTemplate(content_html).render(**context)
    if signatures:
        filled_body += _signatures_block(signatures)
    if verification:
        filled_body += _verification_block(verification)
    full_html = _HTML_WRAPPER.format(body=filled_body)
    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "contract.html"
        html_path.write_text(full_html, encoding="utf-8")
        pdf_path = _html_to_pdf(str(html_path), tmp)
        return storage.save_bytes(Path(pdf_path).read_bytes(), subdir="contracts", suffix=".pdf")


def _docx_to_pdf(docx_path: str, out_dir: str) -> str:
    """LibreOffice headless orqali .docx -> .pdf."""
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
    """O'zgaruvchilarni joylashtirib, PDF yaratadi va saqlaydi. Saqlangan yo'lni qaytaradi."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)

        # 1. docxtpl bilan to'ldirish
        doc = DocxTemplate(template_docx_path)
        doc.render(context)
        filled_docx = tmp_path / "filled.docx"
        doc.save(str(filled_docx))

        # 2. PDF'ga aylantirish
        pdf_path = _docx_to_pdf(str(filled_docx), str(tmp_path))

        # 3. doimiy saqlash
        data = Path(pdf_path).read_bytes()
        return storage.save_bytes(data, subdir="contracts", suffix=".pdf")
