from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
import uuid

from backend.api.deps import SessionDep, CurrentUser
from backend.models.profile_appeal import ProfileUpdateAppeal
from backend.models.user import User
from backend.models.family_membership import FamilyMembership

router = APIRouter()

class ProfileUpdateRequest(BaseModel):
    family_id: str
    requested_full_name: str | None = None
    requested_email: str | None = None
    requested_phone: str | None = None

@router.post("/me/profile-update-request", status_code=status.HTTP_201_CREATED)
def request_profile_update(request: ProfileUpdateRequest, current_user: CurrentUser, db: SessionDep) -> Any:
    """Submit a request to change name, email, or phone. Must provide a family_id context for the Admin to approve."""
    
    # Verify the user actually belongs to this family
    membership = db.query(FamilyMembership).filter(
        FamilyMembership.user_id == current_user.id,
        FamilyMembership.family_id == request.family_id,
        FamilyMembership.status == "Active"
    ).first()
    
    if not membership:
        raise HTTPException(status_code=403, detail="You must be an active member of this family to request a profile update.")
        
    # Check if they already have a pending appeal
    existing = db.query(ProfileUpdateAppeal).filter(
        ProfileUpdateAppeal.user_id == current_user.id,
        ProfileUpdateAppeal.status == "Pending"
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending profile update request. Please wait for Admin approval.")
        
    appeal = ProfileUpdateAppeal(
        user_id=current_user.id,
        family_id=request.family_id,
        requested_full_name=request.requested_full_name,
        requested_email=request.requested_email,
        requested_phone=request.requested_phone
    )
    
    db.add(appeal)
    db.commit()
    db.refresh(appeal)
    
    return {"msg": "Profile update requested successfully. Awaiting Admin approval."}
