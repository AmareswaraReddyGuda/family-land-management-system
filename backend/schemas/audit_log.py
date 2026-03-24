from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional, Dict, Any

class AuditLogResponse(BaseModel):
    id: UUID
    family_id: UUID
    user_id: Optional[UUID]
    action: str
    entity_type: str
    entity_id: UUID
    details: Optional[Dict[str, Any]]
    created_at: datetime

    class Config:
        from_attributes = True
