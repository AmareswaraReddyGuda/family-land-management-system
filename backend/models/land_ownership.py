import uuid
from datetime import datetime
from sqlalchemy import Column, DateTime, Float, ForeignKey, UniqueConstraint, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from backend.core.database import Base

class LandOwnership(Base):
    __tablename__ = "land_ownerships"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    land_id = Column(UUID(as_uuid=True), ForeignKey("lands.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    ownership_percentage = Column(Float, nullable=False)
    status = Column(String, default="Active", nullable=False) # Active, Pending, Rejected
    family_id = Column(UUID(as_uuid=True), ForeignKey("families.id", ondelete="CASCADE"), index=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('land_id', 'user_id', name='uix_land_user_ownership'),
    )

    # Relationships
    user = relationship("User", back_populates="land_ownerships")
    land = relationship("Land", back_populates="ownerships")
    family = relationship("Family")
