from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.models import User
from app.schemas.schemas import (
    LoginRequest,
    OwnerRegister,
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
    # Admin can suspend/block a partner — non-active owners cannot log in.
    if user.role == UserRole.owner and user.business is not None and user.business.status != "active":
        raise HTTPException(status_code=403, detail="Hisob faol emas (to'xtatilgan yoki bloklangan)")
    token = create_access_token(
        subject=user.id, role=user.role.value, extra={"business_id": user.business_id}
    )
    return Token(
        access_token=token, role=user.role, user_id=user.id, business_id=user.business_id
    )


@router.post("/login", response_model=Token)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> Token:
    """JWT login for Admin (lawyer) and Business Owner."""
    return _login(db, body.email, body.password)


@router.post("/register", response_model=Token)
def register(body: OwnerRegister, db: Session = Depends(get_db)) -> Token:
    """A partner self-registers — creates a business + owner account, then auto-logs in."""
    from app.core.crypto import encrypt_str
    from app.models.models import Business

    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status_code=400, detail="Bu email allaqachon ro'yxatdan o'tgan")
    if len(body.password) < 4:
        raise HTTPException(status_code=400, detail="Parol kamida 4 belgi bo'lsin")

    business = Business(name=body.business_name)
    db.add(business)
    db.flush()
    owner = User(
        full_name=body.full_name,
        email=body.email,
        phone=body.phone,
        password_hash=hash_password(body.password),
        password_enc=encrypt_str(body.password),
        role=UserRole.owner,
        business_id=business.id,
    )
    db.add(owner)
    db.flush()
    business.owner_user_id = owner.id
    db.commit()

    token = create_access_token(subject=owner.id, role=owner.role.value, extra={"business_id": owner.business_id})
    return Token(access_token=token, role=owner.role, user_id=owner.id, business_id=owner.business_id)


@router.post("/login-form", response_model=Token)
def login_form(
    form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
) -> Token:
    """For the OpenAPI 'Authorize' button (username = email)."""
    return _login(db, form.username, form.password)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(
    body: ProfileUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> User:
    """Edit own profile (name, phone, position, email)."""
    if body.full_name is not None:
        user.full_name = body.full_name
    if body.phone is not None:
        user.phone = body.phone or None
    if body.position is not None:
        user.position = body.position or None
    if body.email is not None and body.email != user.email:
        new_email = body.email.strip()
        if not new_email:
            raise HTTPException(status_code=400, detail="Email bo'sh bo'lmasin")
        if db.scalar(select(User).where(User.email == new_email, User.id != user.id)):
            raise HTTPException(status_code=400, detail="Bu email allaqachon band")
        user.email = new_email
    db.commit()
    db.refresh(user)
    return user


@router.post("/change-password")
def change_password(
    body: PasswordChange, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    """The user changes their own password."""
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Joriy parol noto'g'ri")
    if len(body.new_password) < 4:
        raise HTTPException(status_code=400, detail="Yangi parol kamida 4 belgi bo'lsin")
    user.password_hash = hash_password(body.new_password)
    # the encrypted copy is also updated for owner (for the admin to view)
    from app.core.crypto import encrypt_str

    user.password_enc = encrypt_str(body.new_password)
    db.commit()
    return {"ok": True}
