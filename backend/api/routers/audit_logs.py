import uuid
import os
from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.api.deps import SessionDep, CurrentUser, require_family_access
from backend.schemas.audit_log import AuditLogResponse
from backend.models.audit_log import AuditLog
from backend.models.land import Land
from backend.services.export import generate_land_pdf

router = APIRouter()

@router.get("/{family_id}", response_model=List[AuditLogResponse])
def list_audit_logs(
    family_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    (Admin/Member Viewers) Fetch immutable audit trails for a specific family boundary.
    """
    require_family_access(family_id, current_user, db)
    
    # Simple order by latest
    logs = db.query(AuditLog).filter(
        AuditLog.family_id == family_id
    ).order_by(AuditLog.created_at.desc()).all()
    
    return logs

@router.get("/{family_id}/lands/{land_id}/pdf", response_class=FileResponse)
def export_land_pdf(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    Generates and downloads a dynamic PDF portfolio report of the specified land geometry.
    """
    require_family_access(family_id, current_user, db)
    
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")
        
    export_dir = os.path.join(os.getcwd(), "backend", "storage", "exports")
    pdf_path = generate_land_pdf(land, export_dir)
    
    return FileResponse(
        path=pdf_path,
        filename=f"{land.name}_Portfolio.pdf",
        media_type="application/pdf"
    )
