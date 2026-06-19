"""Yuklangan .docx ichidan {{o'zgaruvchi}} larni aniqlash (docxtpl jinja undeclared)."""
import re

from docxtpl import DocxTemplate

# {{ key }} yoki {{key}} ko'rinishidagi oddiy o'zgaruvchilar
_VAR_RE = re.compile(r"{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}")


def extract_variables(docx_path: str) -> list[dict]:
    """Shablondagi noyob o'zgaruvchilarni meta bilan qaytaradi.

    filled_by: client_ bilan boshlansa -> mijoz to'ldiradi, aks holda owner.
    """
    keys: list[str] = []
    try:
        doc = DocxTemplate(docx_path)
        # docxtpl jinja o'zgaruvchilarini aniqlaydi
        declared = doc.get_undeclared_template_variables()
        keys = sorted(declared)
    except Exception:
        keys = []

    if not keys:
        # Fallback: matnni regex bilan skanerlash
        from docx import Document

        document = Document(docx_path)
        text = "\n".join(p.text for p in document.paragraphs)
        for table in document.tables:
            for row in table.rows:
                for cell in row.cells:
                    text += "\n" + cell.text
        keys = sorted(set(_VAR_RE.findall(text)))

    variables = []
    for key in keys:
        filled_by = "client" if key.startswith("client_") or key.startswith("mijoz") else "owner"
        variables.append(
            {
                "key": key,
                "label": key.replace("_", " ").capitalize(),
                "type": "text",
                "filled_by": filled_by,
            }
        )
    return variables
