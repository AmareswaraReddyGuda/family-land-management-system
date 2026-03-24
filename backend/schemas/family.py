from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import List

class FamilyBase(BaseModel):
    name: str

class FamilyCreate(FamilyBase):
    pass

class FamilyResponse(FamilyBase):
    id: UUID
    created_at: datetime
    role: str | None = None

    class Config:
        from_attributes = True

class InviteLinkCreate(BaseModel):
    role: str # Member, Viewer

class InviteLinkResponse(BaseModel):
    id: UUID
    token: str
    role: str
    expires_at: datetime
    is_active: bool

    class Config:
        from_attributes = True

class FamilyMemberResponse(BaseModel):
    id: UUID
    user_id: UUID
    role: str
    joined_at: datetime

    class Config:
        from_attributes = True
