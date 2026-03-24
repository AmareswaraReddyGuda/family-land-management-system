import uuid
from typing import Annotated
from fastapi import Depends, HTTPException, status, Header
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import jwt

from backend.core.config import settings
from backend.core.database import SessionLocal
from backend.models.user import User
from backend.models.family_membership import FamilyMembership
from backend.services.auth import verify_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

SessionDep = Annotated[Session, Depends(get_db)]
TokenDep = Annotated[str, Depends(oauth2_scheme)]

def get_current_user(db: SessionDep, token: TokenDep) -> User:
    """Validate JWT token and retrieve the active user."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = verify_token(token)
    if payload is None:
        print("[DEBUG] get_current_user failed: payload is None (verify_token failed)")
        raise credentials_exception
    
    user_id_str: str = payload.get("sub")
    if user_id_str is None:
        raise credentials_exception
    
    try:
        user_uuid = uuid.UUID(user_id_str)
    except ValueError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_uuid).first()
    if user is None:
        print("[DEBUG] get_current_user failed: User not found in DB")
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        print("[DEBUG] get_current_user failed: Inactive user")
        raise HTTPException(status_code=400, detail="Inactive user")
    
    print(f"[DEBUG] get_current_user SUCCESS: {user.id}")
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]

def require_family_access(
    family_id: uuid.UUID, 
    current_user: CurrentUser, 
    db: SessionDep
) -> FamilyMembership:
    """
    Core Multi-Tenancy Enforcer:
    Ensures the current user actually belongs to the provided family_id.
    Yields the membership record (containing 'role') if authorized.
    """
    membership = db.query(FamilyMembership).filter(
        FamilyMembership.user_id == current_user.id,
        FamilyMembership.family_id == family_id,
        FamilyMembership.status == "Active"
    ).first()
    
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this family's records."
        )
    
    return membership
