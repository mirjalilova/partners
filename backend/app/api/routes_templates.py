"""Template builder (Admin/Lawyer): .docx upload + marking variables."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.db.session import get_db
from app.models.enums import TemplateStatus, UserRole
from app.models.models import Business, Template, User
from app.schemas.schemas import TemplateBuilderCreate, TemplateOut, TemplateUpdate
from app.services.docx_parser import extract_variables
from app.services.storage import storage

router = APIRouter(prefix="/templates", tags=["templates"])


def _pdf_to_html(data: bytes) -> str:
    """Layout-aware PDF -> HTML so formatting survives the import:
    larger font -> heading, bold font -> <strong>, page-centered line -> centered."""
    import html as _html
    import io

    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LAParams, LTChar, LTTextContainer, LTTextLine

    blocks: list[dict] = []
    sizes: list[float] = []
    for pi, page in enumerate(extract_pages(io.BytesIO(data), laparams=LAParams())):
        page_blocks: list[dict] = []
        for el in page:
            if not isinstance(el, LTTextContainer):
                continue
            text = el.get_text().strip()
            if not text:
                continue
            char_sizes: list[float] = []
            bold = 0
            total = 0
            for line in el:
                if not isinstance(line, LTTextLine):
                    continue
                for ch in line:
                    if isinstance(ch, LTChar):
                        char_sizes.append(round(ch.size, 1))
                        total += 1
                        if "bold" in (ch.fontname or "").lower():
                            bold += 1
            if not char_sizes:
                continue
            size = max(set(char_sizes), key=char_sizes.count)  # most common size in block
            sizes.append(size)
            page_blocks.append({
                "text": text, "size": size, "y": el.y1, "y0": el.y0, "bold": bool(total and bold / total > 0.55),
                "x0": el.x0, "right": page.width - el.x1, "pw": page.width, "page": pi,
            })
        page_blocks.sort(key=lambda b: -b["y"])  # top-to-bottom reading order
        blocks.extend(page_blocks)

    if not blocks:
        return "<p></p>"
    body_size = max(set(sizes), key=sizes.count)  # the most common size == body text
    body_left = min(b["x0"] for b in blocks)  # the document's left margin (body text starts here)

    def classify(b: dict) -> dict:
        b["centered"] = (b["x0"] - body_left) > 0.012 * b["pw"] and abs(b["x0"] - b["right"]) < 0.05 * b["pw"]
        b["heading"] = b["size"] >= body_size * 1.12
        b["plain"] = not b["heading"] and not b["bold"] and not b["centered"]
        return b

    def ends_sentence(text: str) -> bool:
        return text.rstrip().endswith((".", "!", "?", ":", ";", "»", ")"))

    # pdfminer often splits a wrapped paragraph into one block per visual line. Re-join
    # consecutive plain body lines (same page, similar size) when the previous line does
    # not end a sentence — otherwise the output looks loose/oversized.
    merged: list[dict] = []
    for b in (classify(x) for x in blocks):
        prev = merged[-1] if merged else None
        gap = (prev["y0"] - b["y"]) if prev is not None else 999  # whitespace between prev bottom & current top
        if (
            prev is not None and prev["page"] == b["page"]
            and prev["plain"] and b["plain"]
            and abs(b["size"] - prev["size"]) < 0.6
            and 0 <= gap < 0.9 * body_size  # tight line spacing -> same paragraph
            and not ends_sentence(prev["text"])
        ):
            prev["text"] = prev["text"].rstrip() + " " + b["text"].lstrip()
            prev["y0"] = b["y0"]  # extend the merged block's bottom
        else:
            merged.append(b)

    out: list[str] = []
    for b in merged:
        content = _html.escape(" ".join(b["text"].split()))
        # Preserve the SOURCE font size (clamped) as inline pt so the output matches the
        # original instead of snapping to the document default.
        sz = max(8, min(30, round(b["size"])))
        rules = [f"font-size:{sz}pt"]
        if b["centered"]:
            rules.append("text-align:center")
        style = f' style="{";".join(rules)}"'
        if b["size"] >= body_size * 1.35:
            out.append(f"<h1{style}>{content}</h1>")
        elif b["heading"]:
            out.append(f"<h2{style}>{content}</h2>")
        elif b["bold"]:
            out.append(f"<p{style}><strong>{content}</strong></p>")
        else:
            out.append(f"<p{style}>{content}</p>")
    return "".join(out)


@router.post("/import", dependencies=[Depends(require_admin)])
async def import_document(file: UploadFile = File(...)) -> dict:
    """Open an uploaded .docx (-> HTML, formatting kept) or .pdf (-> HTML, best-effort) in the editor."""
    import io
    import re

    data = await file.read()
    name = (file.filename or "").lower()
    if name.endswith(".docx"):
        import mammoth

        try:
            html_out = mammoth.convert_to_html(io.BytesIO(data)).value or "<p></p>"
        except Exception:
            raise HTTPException(status_code=400, detail="Faylni o'qib bo'lmadi (buzilgan bo'lishi mumkin)")
        # A fully-bold paragraph is a section title -> make it a heading (shows in the outline)
        html_out = re.sub(r"<p>\s*<strong>(.*?)</strong>\s*</p>", r"<h2>\1</h2>", html_out)
        return {"html": html_out}
    if name.endswith(".pdf"):
        try:
            html_out = _pdf_to_html(data)
        except Exception:
            raise HTTPException(status_code=400, detail="PDF o'qib bo'lmadi (buzilgan yoki himoyalangan bo'lishi mumkin)")
        # Scanned/image-only PDFs have no extractable text.
        if len(re.sub(r"<[^>]+>", "", html_out).strip()) < 10:
            raise HTTPException(status_code=400, detail="PDF dan matn topilmadi (skaner qilingan rasm bo'lishi mumkin)")
        return {"html": html_out}
    raise HTTPException(status_code=400, detail="Faqat .docx yoki .pdf qo'llab-quvvatlanadi")


@router.put("/{template_id}", response_model=TemplateOut, dependencies=[Depends(require_admin)])
def update_template(
    template_id: int, body: TemplateUpdate, db: Session = Depends(get_db)
) -> Template:
    """Edit an existing template's title, content and variables."""
    template = db.get(Template, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Shablon topilmadi")
    template.title = body.title
    template.content = body.content
    template.variables = [v.model_dump() for v in body.variables]
    db.commit()
    db.refresh(template)
    return template


@router.post("/builder", response_model=TemplateOut, dependencies=[Depends(require_admin)])
def create_from_builder(
    body: TemplateBuilderCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)
) -> Template:
    """A manually created template (HTML text + variables) — without uploading a file."""
    if not db.get(Business, body.business_id):
        raise HTTPException(status_code=404, detail="Biznes topilmadi")

    template = Template(
        business_id=body.business_id,
        title=body.title,
        category=body.category,
        content=body.content,
        variables=[v.model_dump() for v in body.variables],
        status=TemplateStatus.active,
        created_by_id=admin.id,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.post("", response_model=TemplateOut, dependencies=[Depends(require_admin)])
async def upload_template(
    business_id: int = Form(...),
    title: str = Form(...),
    category: str | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> Template:
    """Uploads a .docx and automatically detects the {{variable}}s inside it."""
    if not db.get(Business, business_id):
        raise HTTPException(status_code=404, detail="Biznes topilmadi")
    if not file.filename or not file.filename.lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Faqat .docx fayl qabul qilinadi")

    data = await file.read()
    docx_path = storage.save_bytes(data, subdir="templates", suffix=".docx")
    variables = extract_variables(docx_path)

    template = Template(
        business_id=business_id,
        title=title,
        category=category,
        docx_file_path=docx_path,
        variables=variables,
        status=TemplateStatus.active,
        created_by_id=admin.id,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.put("/{template_id}/variables", response_model=TemplateOut, dependencies=[Depends(require_admin)])
def update_variables(
    template_id: int, variables: list[dict], db: Session = Depends(get_db)
) -> Template:
    """The admin edits the detected variables (label/type/filled_by)."""
    template = db.get(Template, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Shablon topilmadi")
    template.variables = variables
    db.commit()
    db.refresh(template)
    return template


@router.get("", response_model=list[TemplateOut])
def list_templates(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[Template]:
    """The admin sees all; the owner sees only their own business's."""
    stmt = select(Template).order_by(Template.id.desc())
    if user.role == UserRole.owner:
        stmt = stmt.where(Template.business_id == user.business_id)
    return list(db.scalars(stmt))


@router.get("/{template_id}", response_model=TemplateOut)
def get_template(
    template_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> Template:
    template = db.get(Template, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Shablon topilmadi")
    if user.role == UserRole.owner and template.business_id != user.business_id:
        raise HTTPException(status_code=403, detail="Ruxsat yo'q")
    return template
