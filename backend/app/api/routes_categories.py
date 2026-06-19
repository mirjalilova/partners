"""Categories — managed by the admin (lawyer), selected for templates."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.db.session import get_db
from app.models.models import Category, Template, User
from app.schemas.schemas import CategoryCreate, CategoryOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)))


@router.post("", response_model=CategoryOut, dependencies=[Depends(require_admin)])
def create_category(body: CategoryCreate, db: Session = Depends(get_db)) -> Category:
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Kategoriya nomi bo'sh bo'lmasin")
    if db.scalar(select(Category).where(Category.name == name)):
        raise HTTPException(status_code=400, detail="Bunday kategoriya allaqachon mavjud")
    cat = Category(name=name, color=body.color)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/{category_id}", dependencies=[Depends(require_admin)])
def delete_category(category_id: int, db: Session = Depends(get_db)) -> dict:
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Kategoriya topilmadi")
    used = db.scalar(select(Template).where(Template.category == cat.name))
    if used:
        raise HTTPException(status_code=400, detail="Bu kategoriya shablonlarda ishlatilmoqda — o'chirib bo'lmaydi")
    db.delete(cat)
    db.commit()
    return {"ok": True}
