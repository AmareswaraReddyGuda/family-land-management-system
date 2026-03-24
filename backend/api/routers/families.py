import uuid
import secrets
from datetime import datetime, timedelta
from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.deps import SessionDep, CurrentUser, require_family_access
from backend.schemas.family import FamilyCreate, FamilyResponse, InviteLinkCreate, InviteLinkResponse, FamilyMemberResponse
from backend.models.family import Family
from backend.models.family_membership import FamilyMembership
from backend.models.invite_link import InviteLink
from backend.models.user import User
from backend.models.land import Land
from backend.models.profile_appeal import ProfileUpdateAppeal
from backend.models.land_ownership import LandOwnership
from pydantic import BaseModel

class RoleUpdateRequest(BaseModel):
    role: str # "Admin", "Member", "Viewer"

router = APIRouter()

@router.post("", response_model=FamilyResponse)
@router.post("/", response_model=FamilyResponse, include_in_schema=False)
def create_family(family_data: FamilyCreate, current_user: CurrentUser, db: SessionDep) -> Any:
    """
    Creates a new family boundary. The creator automatically becomes the Admin.
    """
    family = Family(name=family_data.name)
    db.add(family)
    db.commit()
    db.refresh(family)

    # Establish the creating User as the Admin of this Family
    membership = FamilyMembership(
        user_id=current_user.id,
        family_id=family.id,
        role="Admin"
    )
    db.add(membership)
    db.commit()
    
    return family

@router.get("", response_model=List[FamilyResponse])
@router.get("/", response_model=List[FamilyResponse], include_in_schema=False)
def list_families(current_user: CurrentUser, db: SessionDep) -> Any:
    """
    Returns all families the current user is a member of, with their injected role.
    """
    memberships = db.query(FamilyMembership).filter(
        FamilyMembership.user_id == current_user.id,
        FamilyMembership.status == "Active"
    ).all()
    
    # Map roles quickly
    family_role_map = {m.family_id: m.role for m in memberships}
    family_ids = list(family_role_map.keys())
    
    families = db.query(Family).filter(Family.id.in_(family_ids)).all()
    
    # Bundle family data physically with the user's pivot role
    result = []
    for f in families:
        result.append({
            "id": f.id,
            "name": f.name,
            "created_at": f.created_at,
            "role": family_role_map.get(f.id)
        })
        
    return result

@router.post("/{family_id}/invite-links", response_model=InviteLinkResponse)
def create_invite_link(
    family_id: uuid.UUID,
    invite_data: InviteLinkCreate,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    (Admin Only) Retrieves or generates a permanent, reusable invite link for a specific role.
    """
    membership = require_family_access(family_id, current_user, db)
    
    # ANY member/viewer can generate coordinate links to invite others,
    # as the new users will still go to Pending status for Admin review.
        
    if invite_data.role not in ["Member", "Viewer"]:
        raise HTTPException(status_code=400, detail="Invalid role. Select 'Member' or 'Viewer'.")

    # Check if a permanent link already exists for this exact role in this family
    existing_link = db.query(InviteLink).filter(
        InviteLink.family_id == family_id,
        InviteLink.role == invite_data.role,
        InviteLink.is_active == True
    ).first()

    if existing_link:
        return existing_link

    # Generate new permanent cryptographically safe random token
    token = secrets.token_urlsafe(32)
    # Permanent links effectively don't expire, setting far future date
    expires = datetime.utcnow() + timedelta(days=365 * 100) 

    invite = InviteLink(
        family_id=family_id,
        token=token,
        role=invite_data.role,
        expires_at=expires
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)
    
    return invite

@router.post("/join/{token}")
def join_family(token: str, current_user: CurrentUser, db: SessionDep) -> Any:
    """
    Consumes an invite link token to yield a new FamilyMembership.
    """
    invite = db.query(InviteLink).filter(InviteLink.token == token, InviteLink.is_active == True).first()
    
    if not invite or invite.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invite link is invalid or expired.")
        
    # Check if already a member
    existing = db.query(FamilyMembership).filter(
        FamilyMembership.family_id == invite.family_id,
        FamilyMembership.user_id == current_user.id
    ).first()
    
    if existing:
        return {"msg": "You are already a member of this family."}
        
    # Link User to Family
    # Notice: We explicitly DO NOT disable the InviteLink here.
    # Because links are permanently generated per (family_id, role), they are infinite-use.
    # Link User to Family as Pending
    membership = FamilyMembership(
        user_id=current_user.id,
        family_id=invite.family_id,
        role=invite.role,
        status="Pending"
    )
    db.add(membership)
    db.commit()
    
    # Get Family name for frontend UI
    from backend.models.family import Family
    family = db.query(Family).filter(Family.id == invite.family_id).first()
    family_name = family.name if family else "Workspace"
    
    return {"msg": "Joined family successfully. Awaiting Admin Approval.", "role": invite.role, "family_id": invite.family_id, "family_name": family_name}

class ApprovalRequest(BaseModel):
    action: str # "Approve" or "Reject"

@router.get("/{family_id}/members")
def get_family_members(family_id: uuid.UUID, current_user: CurrentUser, db: SessionDep) -> Any:
    require_family_access(family_id, current_user, db)
    
    memberships = db.query(FamilyMembership).filter(FamilyMembership.family_id == family_id).all()
    result = []
    for m in memberships:
        user = db.query(User).filter(User.id == m.user_id).first()
        if user:
            result.append({
                "id": str(m.id),
                "user_id": str(user.id),
                "role": m.role,
                "status": m.status,
                "joined_at": str(m.joined_at),
                "user_email": user.email,
                "user_phone": user.phone,
                "full_name": user.full_name
            })
    return result

@router.put("/{family_id}/members/{user_id}/approve")
def approve_family_member(
    family_id: uuid.UUID,
    user_id: uuid.UUID,
    request: ApprovalRequest,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can approve members.")
        
    target = db.query(FamilyMembership).filter(
        FamilyMembership.family_id == family_id,
        FamilyMembership.user_id == user_id
    ).first()
    
    if not target:
        raise HTTPException(status_code=404, detail="Membership not found.")
        
    if request.action == "Approve":
        target.status = "Active"
    elif request.action == "Reject":
        db.delete(target)
    else:
        raise HTTPException(status_code=400, detail="Invalid action")
        
    db.commit()
    return {"msg": f"Member {request.action}d successfully"}

@router.put("/{family_id}/members/{user_id}/role")
def update_family_member_role(
    family_id: uuid.UUID,
    user_id: uuid.UUID,
    request: RoleUpdateRequest,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can change roles.")
        
    if request.role not in ["Admin", "Member", "Viewer"]:
        raise HTTPException(status_code=400, detail="Invalid role.")
        
    target = db.query(FamilyMembership).filter(
        FamilyMembership.family_id == family_id,
        FamilyMembership.user_id == user_id
    ).first()
    
    if not target:
        raise HTTPException(status_code=404, detail="Membership not found.")
        
    target.role = request.role
    db.commit()
    return {"msg": f"Role updated to {request.role}"}

@router.get("/{family_id}/approvals/all")
def get_all_approvals(family_id: uuid.UUID, current_user: CurrentUser, db: SessionDep) -> Any:
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can view unified approvals.")
        
    approvals = []
    
    # 1. Memberships
    pending_members = db.query(FamilyMembership).filter(
        FamilyMembership.family_id == family_id,
        FamilyMembership.status == "Pending"
    ).all()
    
    for m in pending_members:
        user = db.query(User).filter(User.id == m.user_id).first()
        if user:
            approvals.append({
                "id": str(m.user_id), 
                "type": "membership",
                "title": f"New Member: {user.full_name or user.email}",
                "description": f"Has requested to join as {m.role}.",
                "created_at": m.joined_at
            })
        
    # 2. Lands
    pending_lands = db.query(Land).filter(
        Land.family_id == family_id,
        Land.status == "Pending"
    ).all()
    
    for l in pending_lands:
        approvals.append({
            "id": str(l.id),
            "type": "land",
            "title": f"Property: {l.name}",
            "description": f"New property addition. Awaiting review.",
            "created_at": l.created_at
        })
        
    # 3. Profile Appeals 
    pending_appeals = db.query(ProfileUpdateAppeal).filter(
        ProfileUpdateAppeal.family_id == family_id,
        ProfileUpdateAppeal.status == "Pending"
    ).all()
    
    for p in pending_appeals:
        user = db.query(User).filter(User.id == p.user_id).first()
        user_display = user.full_name or user.email if user else "Unknown"
        
        title = f"Profile Change: {user_display}"
        desc = "Requested to update profile information."
            
        approvals.append({
            "id": str(p.id),
            "type": "profile",
            "title": title,
            "description": desc,
            "created_at": p.created_at
        })
        
    # 4. Equity Appeals
    pending_equity = db.query(LandOwnership).filter(
        LandOwnership.family_id == family_id,
        LandOwnership.status == "Pending"
    ).all()
    
    for eq in pending_equity:
        user = db.query(User).filter(User.id == eq.user_id).first()
        land = db.query(Land).filter(Land.id == eq.land_id).first()
        user_display = user.full_name or user.email if user else "Unknown"
        land_name = land.name if land else "Unknown Property"
        
        approvals.append({
            "id": str(eq.id),
            "type": "equity",
            "title": f"Equity Claim: {user_display}",
            "description": f"Requested {eq.ownership_percentage}% ownership of {land_name}.",
            "created_at": eq.created_at
        })
    
    # Sort by created_at descending
    approvals.sort(key=lambda x: x["created_at"], reverse=True)
    return approvals

class ActionRequest(BaseModel):
    action: str
    item_type: str

@router.post("/{family_id}/approvals/{item_id}/action")
def resolve_approval_action(
    family_id: uuid.UUID,
    item_id: uuid.UUID,
    request: ActionRequest,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can resolve approvals.")
        
    if request.item_type == "membership":
        target = db.query(FamilyMembership).filter(
            FamilyMembership.family_id == family_id,
            FamilyMembership.user_id == item_id
        ).first()
        if not target:
            raise HTTPException(status_code=404, detail="Membership not found.")
        if request.action == "approve":
            target.status = "Active"
        else:
            db.delete(target)
            
    elif request.item_type == "land":
        target = db.query(Land).filter(
            Land.family_id == family_id,
            Land.id == item_id
        ).first()
        if not target:
            raise HTTPException(status_code=404, detail="Land not found.")
        if request.action == "approve":
            target.status = "Approved"
        else:
            target.status = "Rejected"
            
    elif request.item_type == "profile":
        target = db.query(ProfileUpdateAppeal).filter(
            ProfileUpdateAppeal.family_id == family_id,
            ProfileUpdateAppeal.id == item_id
        ).first()
        if not target:
            raise HTTPException(status_code=404, detail="Appeal not found.")
            
        if request.action == "approve":
            target.status = "Approved"
            
            # Actual Profile Update Handling
            user = db.query(User).filter(User.id == target.user_id).first()
            if user:
                if target.requested_full_name:
                    user.full_name = target.requested_full_name
                if target.requested_email:
                    user.email = target.requested_email
                if target.requested_phone:
                    user.phone = target.requested_phone
        else:
            target.status = "Rejected"
            
    elif request.item_type == "equity":
        target = db.query(LandOwnership).filter(
            LandOwnership.family_id == family_id,
            LandOwnership.id == item_id
        ).first()
        if not target:
            raise HTTPException(status_code=404, detail="Equity claim not found.")
            
        if request.action == "approve":
            # Find the primary owner (usually the Admin or whoever has the largest block)
            # Simplest heuristic: grab the largest active holder to deduct from.
            primary_owner = db.query(LandOwnership).filter(
                LandOwnership.land_id == target.land_id,
                LandOwnership.status == "Active",
                LandOwnership.user_id != target.user_id
            ).order_by(LandOwnership.ownership_percentage.desc()).first()
            
            if not primary_owner or primary_owner.ownership_percentage < target.ownership_percentage:
                raise HTTPException(status_code=400, detail="Insufficient total equity available from primary owner to grant this request.")
                
            # Deduct from primary owner
            primary_owner.ownership_percentage -= target.ownership_percentage
            # Activate the requester's grant
            target.status = "Active"
        else:
            target.status = "Rejected"
            
    else:
        raise HTTPException(status_code=400, detail="Invalid item_type.")
        
    db.commit()
    return {"msg": f"{request.item_type} request {request.action}d."}
