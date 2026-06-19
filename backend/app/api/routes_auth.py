from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.models import User
from app.schemas.schemas import (
    LoginRequest,
    PasswordChange,
    ProfileUpdate,
    Token,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _login(db: Session, email: str, password: str) -> Token:
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email yoki parol noto'g'ri")
    token = create_access_token(
        subject=user.id, role=user.role.value, extra={"business_id": user.business_id}
    )
    return Token(
        access_token=token, role=user.role, user_id=user.id, business_id=user.business_id
    )


@router.post("/login", response_model=Token)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> Token:
    """Admin (yurist) va Business Owner uchun JWT login."""
    return _login(db, body.email, body.password)


@router.post("/login-form", response_model=Token)
def login_form(
    form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
) -> Token:
    """OpenAPI 'Authorize' tugmasi uchun (username = email)."""
    return _login(db, form.username, form.password)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(
    body: ProfileUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> User:
    """O'z profilini tahrirlash (ism, telefon, lavozim)."""
    if body.full_name is not None:
        user.full_name = body.full_name
    if body.phone is not None:
        user.phone = body.phone or None
    if body.position is not None:
        user.position = body.position or None
    db.commit()
    db.refresh(user)
    return user


@router.post("/change-password")
def change_password(
    body: PasswordChange, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    """Foydalanuvchi o'z parolini o'zgartiradi."""
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Joriy parol noto'g'ri")
    if len(body.new_password) < 4:
        raise HTTPException(status_code=400, detail="Yangi parol kamida 4 belgi bo'lsin")
    user.password_hash = hash_password(body.new_password)
    # owner uchun shifrlangan nusxa ham yangilanadi (admin ko'rishi uchun)
    from app.core.crypto import encrypt_str

    user.password_enc = encrypt_str(body.new_password)
    db.commit()
    return {"ok": True}
