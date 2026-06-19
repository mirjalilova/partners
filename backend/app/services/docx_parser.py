"""Detect {{variable}}s inside an uploaded .docx (docxtpl jinja undeclared)."""
import re

from docxtpl import DocxTemplate

# Simple variables of the form {{ key }} or {{key}}
_VAR_RE = re.compile(r"{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}")


def extract_variables(docx_path: str) -> list[dict]:
    """Returns the unique variables in the template with their meta.

    filled_by: if it starts with client_ -> the client fills it in, otherwise owner.
    """
    keys: list[str] = []
    try:
        doc = DocxTemplate(docx_path)
        # docxtpl detects the jinja variables
        declared = doc.get_undeclared_template_variables()
        keys = sorted(declared)
    except Exception:
        keys = []

    if not keys:
        # Fallback: scan the text with regex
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
