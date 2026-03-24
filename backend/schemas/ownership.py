from pydantic import BaseModel
from uuid import UUID
from datetime import datetime

class LandStatusUpdate(BaseModel):
    status: str # 'Pending', 'Approved', 'Rejected'

class OwnershipTransfer(BaseModel):
    from_user_id: UUID
    to_user_id: UUID
    percentage_to_transfer: float

class LandOwnershipAppeal(BaseModel):
    ownership_percentage: float

class AppealReview(BaseModel):
    action: str # Approve, Reject

class LandOwnershipResponse(BaseModel):
    id: UUID
    land_id: UUID
    user_id: UUID
    ownership_percentage: float
    family_id: UUID
    status: str
    created_at: datetime

    class Config:
        from_attributes = True
