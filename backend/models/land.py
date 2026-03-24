import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Float, ForeignKey, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID, JSONB
from backend.core.database import Base

class Land(Base):
    __tablename__ = "lands"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    family_id = Column(UUID(as_uuid=True), ForeignKey("families.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String, nullable=False)
    
    # Stores WGS84 GeoJSON dict directly
    geometry = Column(JSONB, nullable=False) 
    
    # Core Shapely explicit calculated metric
    area_sqm = Column(Float, nullable=False) 
    centroid_lat = Column(Float, nullable=True)
    centroid_lng = Column(Float, nullable=True)
    is_irrigated = Column(Boolean, default=False, nullable=False)
    
    status = Column(String, nullable=False, default="Pending", index=True) # Pending, Approved, Rejected
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    from sqlalchemy.orm import relationship
    ownerships = relationship("LandOwnership", back_populates="land", cascade="all, delete-orphan")

class Document(Base):
    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    land_id = Column(UUID(as_uuid=True), ForeignKey("lands.id", ondelete="CASCADE"), index=True, nullable=False)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    version = Column(Integer, default=1)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
