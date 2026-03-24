from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from uuid import UUID
from datetime import datetime

class DirectionalPoint(BaseModel):
    bearing: float = Field(..., description="Angle in degrees from True North (0-360)")
    distance: float = Field(..., description="Distance in meters")

class DirectionalInput(BaseModel):
    start_lat: float
    start_lng: float
    points: List[DirectionalPoint]

class LandCreate(BaseModel):
    name: str
    geometry: Optional[Dict[str, Any]] = Field(None, description="Standard GeoJSON Polygon Dictionary")
    directional_input: Optional[DirectionalInput] = Field(None, description="Inputs for Directional Mode")
    manual_area_sqm: Optional[float] = Field(None, description="Bypass geometry and manually assert area")
    is_irrigated: Optional[bool] = Field(False, description="Whether the land is irrigated vs dry")

class LandUpdate(BaseModel):
    name: Optional[str] = None
    is_irrigated: Optional[bool] = None
    geometry: Optional[Dict[str, Any]] = None

class LandResponse(BaseModel):
    id: UUID
    family_id: UUID
    name: str
    geometry: Dict[str, Any]
    area_sqm: float
    centroid_lat: float | None
    centroid_lng: float | None
    is_irrigated: bool
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ConvertedMetrics(BaseModel):
    sqm: float
    sqft: float
    acres: float
    cents: float
    gunthas: float

class LandMetricsResponse(LandResponse):
    metrics: ConvertedMetrics
