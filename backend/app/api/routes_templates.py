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


@router.post("/import", dependencies=[Depends(require_admin)])
async def import_document(file: UploadFile = File(...)) -> dict:
    """Open an uploaded .docx (-> HTML, formatting kept) or .pdf (-> text) in the editor."""
    import html as _html
    import io

    data = await file.read()
    name = (file.filename or "").lower()
    if name.endswith(".docx"):
        import re

        import mammoth

        html_out = mammoth.convert_to_html(io.BytesIO(data)).value or "<p></p>"
        # A fully-bold paragraph is a section title -> make it a heading (shows in the outline)
        html_out = re.sub(r"<p>\s*<strong>(.*?)</strong>\s*</p>", r"<h2>\1</h2>", html_out)
        return {"html": html_out}
    if name.endswith(".pdf"):
        from pdfminer.high_level import extract_text

        text = extract_text(io.BytesIO(data)) or ""
        paras = [p.strip() for p in text.split("\n\n") if p.strip()]
        body = "".join(f"<p>{_html.escape(p)}</p>" for p in paras) or "<p></p>"
        return {"html": body}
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
