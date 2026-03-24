import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from backend.core.database import Base

class ProfileUpdateAppeal(Base):
    __tablename__ = "profile_update_appeals"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    
    # Needs a family_id for routing the approval to the correct Admin dashboard
    family_id = Column(UUID(as_uuid=True), ForeignKey("families.id", ondelete="CASCADE"), index=True, nullable=False)
    
    requested_full_name = Column(String, nullable=True)
    requested_email = Column(String, nullable=True)
    requested_phone = Column(String, nullable=True)
    
    status = Column(String, nullable=False, default="Pending", index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    from sqlalchemy.orm import relationship
    user = relationship("User")
    family = relationship("Family")
