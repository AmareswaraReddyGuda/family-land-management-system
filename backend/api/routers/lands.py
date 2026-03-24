import uuid
import os
import shutil
from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.api.deps import SessionDep, CurrentUser, require_family_access
from backend.schemas.land import LandCreate, LandResponse, LandMetricsResponse, LandUpdate
from backend.schemas.ownership import LandStatusUpdate, OwnershipTransfer, LandOwnershipResponse, LandOwnershipAppeal, AppealReview
from backend.schemas.document import DocumentResponse
from backend.models.land import Land, Document
from backend.models.land_ownership import LandOwnership
from backend.models.user import User
from backend.models.family import Family
from backend.services.geometry import (
    generate_polygon_from_directional,
    calculate_polygon_metrics,
    convert_metrics
)
from backend.services.audit import create_audit_log
from backend.services.pdf_exporter import generate_family_report

import json
from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile, Form

# Lands Router dynamically injected into Family context
router = APIRouter()

@router.post("/{family_id}", response_model=LandResponse)
def create_land(
    family_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep,
    land_data_json: str = Form(...),
    document: UploadFile = File(None)
) -> Any:
    """
    (Member/Admin) Submit a new Land geometry boundary for the family.
    Accepts multipart/form-data containing the JSON string of land data and an optional document.
    Calculates Area natively on ingest using Shapely.
    """
    # 1. Enforce Multitenancy security rules
    membership = require_family_access(family_id, current_user, db)
    if membership.role == "Viewer":
        raise HTTPException(status_code=403, detail="Viewers cannot create land.")

    try:
        land_dict = json.loads(land_data_json)
        land_data = LandCreate(**land_dict)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid land_data JSON: {str(e)}")

    # 2. Extract Geometry (Mode Router)
    geojson_geometry = None
    area_sqm = 0.0
    centroid_y, centroid_x = None, None

    if land_data.manual_area_sqm is not None and not land_data.geometry and not land_data.directional_input:
        # Mode 4: Pure Manual Area (No Map)
        area_sqm = land_data.manual_area_sqm
    elif land_data.directional_input:
        # Mode 1: Construct Polygon using Geodesics
        geojson_geometry = generate_polygon_from_directional(
            start_lat=land_data.directional_input.start_lat,
            start_lng=land_data.directional_input.start_lng,
            edges=land_data.directional_input.points
        )
        try:
            area_sqm, centroid_y, centroid_x = calculate_polygon_metrics(geojson_geometry)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid Geometry Output: {str(e)}")
    elif land_data.geometry:
        # Mode 2 & 3: Raw Map Click GeoJSON or Lat/Lng Array
        geojson_geometry = land_data.geometry
        try:
            area_sqm, centroid_y, centroid_x = calculate_polygon_metrics(geojson_geometry)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid Geometry Output: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Must provide geometry, directional_input, or manual_area_sqm")

    # 3. Determine status based on role
    new_status = "Approved" if membership.role == "Admin" else "Pending"

    # 4. Save to DB natively
    new_land = Land(
        family_id=family_id,
        name=land_data.name,
        geometry=geojson_geometry,
        area_sqm=area_sqm,
        centroid_lat=centroid_y,
        centroid_lng=centroid_x,
        is_irrigated=land_data.is_irrigated,
        status=new_status # Auto-Approve Admin Submissions
    )
    db.add(new_land)
    db.commit()
    db.refresh(new_land)
    
    # 5. Automatically allocate 100% ownership to the uploader pending approval
    ownership = LandOwnership(
        land_id=new_land.id,
        user_id=current_user.id,
        family_id=family_id,
        ownership_percentage=100.0
    )
    db.add(ownership)
    db.commit()

    # 6. Audit Logging
    create_audit_log(
        db=db,
        family_id=family_id,
        user_id=current_user.id,
        action="CREATE_LAND",
        entity_type="Land",
        entity_id=new_land.id,
        details={"name": new_land.name, "area_sqm": new_land.area_sqm}
    )

    # 7. Process Optional Document
    if document:
        storage_dir = os.path.join(os.getcwd(), "backend", "storage", str(family_id), str(new_land.id))
        os.makedirs(storage_dir, exist_ok=True)
        
        file_uuid = str(uuid.uuid4())
        safe_filename = f"{file_uuid}_{document.filename}"
        file_path = os.path.join(storage_dir, safe_filename)

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(document.file, buffer)

        new_doc = Document(
            land_id=new_land.id,
            filename=document.filename,
            file_path=file_path,
            version=1
        )
        db.add(new_doc)
        db.commit()
    
        create_audit_log(
            db=db,
            family_id=family_id,
            user_id=current_user.id,
            action="UPLOAD_DOCUMENT",
            entity_type="Document",
            entity_id=new_doc.id,
            details={"filename": new_doc.filename, "version": 1, "note": "Initial submission via multipart"}
        )

    return new_land

@router.get("/{family_id}", response_model=List[LandResponse])
def list_lands(
    family_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    List all lands scoped securely inside the family multi-tenant partition.
    """
    # Secure validation
    require_family_access(family_id, current_user, db)
    
    lands = db.query(Land).filter(Land.family_id == family_id).all()
    return lands

@router.get("/{family_id}/{land_id}", response_model=Any)
def get_land_details(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    Fetch a single land and its associated ownership percentages.
    """
    require_family_access(family_id, current_user, db)
    
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")
        
    ownerships = db.query(LandOwnership).filter(LandOwnership.land_id == land_id).all()
    owners_data = []
    
    for own in ownerships:
        user = db.query(User).filter(User.id == own.user_id).first()
        owners_data.append({
            "ownership_percentage": own.ownership_percentage,
            "status": own.status,
            "user_id": str(user.id) if user else None,
            "full_name": user.full_name if user else "Unknown",
            "phone": user.phone if user else None,
            "email": user.email if user else None
        })
        
    metrics_dict = convert_metrics(land.area_sqm)
    
    return {
        "id": str(land.id),
        "family_id": str(land.family_id),
        "name": land.name,
        "geometry": land.geometry,
        "area_sqm": land.area_sqm,
        "centroid_lat": land.centroid_lat,
        "centroid_lng": land.centroid_lng,
        "is_irrigated": land.is_irrigated,
        "status": land.status,
        "created_at": land.created_at,
        "updated_at": land.updated_at,
        "metrics": metrics_dict,
        "ownerships": owners_data
    }

@router.put("/{family_id}/{land_id}", response_model=LandResponse)
def update_land(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    land_update: LandUpdate,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """(Member/Admin) Edit a land's fundamental properties or geometry."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role == "Viewer":
        raise HTTPException(status_code=403, detail="Viewers cannot edit land.")
    
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    old_status = land.status

    if land_update.name is not None:
        land.name = land_update.name
    if land_update.is_irrigated is not None:
        land.is_irrigated = land_update.is_irrigated
        
    if land_update.geometry is not None:
        try:
            area_sqm, centroid_y, centroid_x = calculate_polygon_metrics(land_update.geometry)
            land.geometry = land_update.geometry
            land.area_sqm = area_sqm
            land.centroid_lat = centroid_y
            land.centroid_lng = centroid_x
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid Geometry Output: {str(e)}")

    # ALWAYS flag altered records for Admin Re-Approval unless the editor IS the Admin
    if membership.role != "Admin":
        land.status = "Pending"
        
    db.commit()
    db.refresh(land)
    
    create_audit_log(
        db=db, family_id=family_id, user_id=current_user.id, action="UPDATE_LAND",
        entity_type="Land", entity_id=land.id, details={"status_shifted": f"{old_status} -> {land.status}", "updates": land_update.model_dump(exclude_unset=True)}
    )
    return land

@router.delete("/{family_id}/{land_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_land(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> None:
    """(Admin Only) Fully delete a land and cascade destroy its dependencies."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can delete land.")
        
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")
        
    land_name = land.name
    db.delete(land)
    db.commit()
    
    create_audit_log(
        db=db, family_id=family_id, user_id=current_user.id, action="DELETE_LAND",
        entity_type="Land", entity_id=land_id, details={"name": land_name}
    )

@router.get("/{family_id}/{land_id}/metrics", response_model=LandMetricsResponse)
def get_land_metrics(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """
    Retrieves the raw unit conversions for external/frontend display in Cents, Acres, etc.
    """
    require_family_access(family_id, current_user, db)
    
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")
        
    metrics_dict = convert_metrics(land.area_sqm)
    
    # Map raw ORM dict to Pydantic dynamically
    return {
        "id": land.id,
        "family_id": land.family_id,
        "name": land.name,
        "geometry": land.geometry,
        "area_sqm": land.area_sqm,
        "centroid_lat": land.centroid_lat,
        "centroid_lng": land.centroid_lng,
        "is_irrigated": land.is_irrigated,
        "status": land.status,
        "created_at": land.created_at,
        "updated_at": land.updated_at,
        "metrics": metrics_dict
    }

@router.put("/{family_id}/{land_id}/status", response_model=LandResponse)
def update_land_status(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    status_update: LandStatusUpdate,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """(Admin Only) Approve or Reject a submitted land."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can approve or reject lands")

    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    if status_update.status not in ["Approved", "Rejected", "Pending"]:
        raise HTTPException(status_code=400, detail="Invalid status")

    old_status = land.status
    land.status = status_update.status
    db.commit()
    db.refresh(land)

    # Audit Logging
    create_audit_log(
        db=db,
        family_id=family_id,
        user_id=current_user.id,
        action="UPDATE_STATUS",
        entity_type="Land",
        entity_id=land.id,
        details={"old_status": old_status, "new_status": land.status}
    )

    return land

@router.post("/{family_id}/{land_id}/transfer", response_model=LandOwnershipResponse)
def transfer_ownership(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    transfer_data: OwnershipTransfer,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """(Admin/Member) Transfer ownership percentage from one user to another."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role == "Viewer":
        raise HTTPException(status_code=403, detail="Viewers cannot transfer ownership")

    if membership.role == "Member" and str(transfer_data.from_user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Members can only transfer their own equity")

    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    if transfer_data.percentage_to_transfer <= 0:
        raise HTTPException(status_code=400, detail="Transfer amount must be positive")

    # Verify sender has enough ownership
    sender_ownership = db.query(LandOwnership).filter(
        LandOwnership.land_id == land_id,
        LandOwnership.user_id == transfer_data.from_user_id
    ).first()

    if not sender_ownership or sender_ownership.ownership_percentage < transfer_data.percentage_to_transfer:
        raise HTTPException(status_code=400, detail="Sender does not own enough percentage to transfer")

    # Deduct from sender
    sender_ownership.ownership_percentage -= transfer_data.percentage_to_transfer
    if sender_ownership.ownership_percentage == 0:
        db.delete(sender_ownership)

    # Add to receiver
    receiver_ownership = db.query(LandOwnership).filter(
        LandOwnership.land_id == land_id,
        LandOwnership.user_id == transfer_data.to_user_id
    ).first()

    if receiver_ownership:
        receiver_ownership.ownership_percentage += transfer_data.percentage_to_transfer
    else:
        receiver_ownership = LandOwnership(
            land_id=land_id,
            user_id=transfer_data.to_user_id,
            family_id=family_id,
            ownership_percentage=transfer_data.percentage_to_transfer
        )
        db.add(receiver_ownership)

    db.commit()
    db.refresh(receiver_ownership)

    # Audit Logging
    create_audit_log(
        db=db,
        family_id=family_id,
        user_id=current_user.id,
        action="TRANSFER_OWNERSHIP",
        entity_type="LandOwnership",
        entity_id=land.id,
        details={
            "from_user_id": str(transfer_data.from_user_id),
            "to_user_id": str(transfer_data.to_user_id),
            "percentage_transferred": transfer_data.percentage_to_transfer
        }
    )

    return receiver_ownership

@router.post("/{family_id}/{land_id}/appeal", response_model=LandOwnershipResponse)
def create_ownership_appeal(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    appeal_data: LandOwnershipAppeal,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """Submit a request for ownership percentage of a specific land."""
    require_family_access(family_id, current_user, db)

    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    # Check if they already have an ownership or pending appeal
    existing = db.query(LandOwnership).filter(
        LandOwnership.land_id == land_id,
        LandOwnership.user_id == current_user.id
    ).first()
    
    if existing:
        if existing.status == "Active":
            raise HTTPException(status_code=400, detail="You already have active ownership of this land")
        else:
            raise HTTPException(status_code=400, detail="You already have a pending appeal for this land")

    appeal = LandOwnership(
        land_id=land_id,
        user_id=current_user.id,
        family_id=family_id,
        ownership_percentage=appeal_data.ownership_percentage,
        status="Pending"
    )
    db.add(appeal)
    db.commit()
    db.refresh(appeal)
    return appeal

@router.get("/{family_id}/ownership/appeals")
def list_ownership_appeals(
    family_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """(Admin Only) List all pending land ownership appeals."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role != "Admin":
        raise HTTPException(status_code=403, detail="Only Admins can view appeals")
        
    appeals = db.query(LandOwnership).filter(
        LandOwnership.family_id == family_id,
        LandOwnership.status == "Pending"
    ).all()
    
    res = []
    for a in appeals:
        user = db.query(User).filter(User.id == a.user_id).first()
        land = db.query(Land).filter(Land.id == a.land_id).first()
        res.append({
            "id": a.id,
            "land_name": land.name if land else "Unknown",
            "user_email": user.email if user else None,
            "user_phone": user.phone if user else None,
            "full_name": user.full_name if user else None,
            "ownership_percentage": a.ownership_percentage,
            "created_at": a.created_at
        })
    return res



@router.post("/{family_id}/{land_id}/documents", response_model=DocumentResponse)
def upload_document(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep,
    file: UploadFile = File(...)
) -> Any:
    """Upload a document associated with a specific land."""
    membership = require_family_access(family_id, current_user, db)
    if membership.role == "Viewer":
        raise HTTPException(status_code=403, detail="Viewers cannot upload documents")

    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    # Ensure storage exists
    storage_dir = os.path.join(os.getcwd(), "backend", "storage", str(family_id), str(land_id))
    os.makedirs(storage_dir, exist_ok=True)

    # Calculate Version (increment based on existing)
    existing_docs = db.query(Document).filter(Document.land_id == land_id).count() 
    new_version = existing_docs + 1
    
    file_uuid = str(uuid.uuid4())
    safe_filename = f"{file_uuid}_{file.filename}"
    file_path = os.path.join(storage_dir, safe_filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    new_doc = Document(
        land_id=land_id,
        filename=file.filename,
        file_path=file_path,
        version=new_version
    )
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)

    # Audit Logging
    create_audit_log(
        db=db,
        family_id=family_id,
        user_id=current_user.id,
        action="UPLOAD_DOCUMENT",
        entity_type="Document",
        entity_id=new_doc.id,
        details={"filename": new_doc.filename, "version": new_doc.version}
    )

    return new_doc

@router.get("/{family_id}/{land_id}/documents", response_model=List[DocumentResponse])
def list_documents(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """List all documents for a specific land."""
    require_family_access(family_id, current_user, db)
    
    land = db.query(Land).filter(Land.id == land_id, Land.family_id == family_id).first()
    if not land:
        raise HTTPException(status_code=404, detail="Land not found")

    documents = db.query(Document).filter(Document.land_id == land_id).all()
    return documents

@router.get("/{family_id}/{land_id}/documents/{doc_id}/download", response_class=FileResponse)
def download_document(
    family_id: uuid.UUID,
    land_id: uuid.UUID,
    doc_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """Securely resolve and stream an uploaded land document to the user."""
    require_family_access(family_id, current_user, db)
    doc = db.query(Document).filter(Document.id == doc_id, Document.land_id == land_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    import os
    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="File physical asset missing from disk")
        
    return FileResponse(path=doc.file_path, filename=doc.filename)

@router.get("/{family_id}/export/pdf", response_class=FileResponse)
def export_lands_pdf(
    family_id: uuid.UUID,
    current_user: CurrentUser,
    db: SessionDep
) -> Any:
    """Generate a dynamic reportlab PDF catalog array for a family."""
    require_family_access(family_id, current_user, db)
    
    family = db.query(Family).filter(Family.id == family_id).first()
    lands = db.query(Land).filter(Land.family_id == family_id).all()
    
    import os
    storage_dir = os.path.join(os.getcwd(), "backend", "storage", str(family_id), "exports")
    pdf_path = generate_family_report(family.name, lands, storage_dir)
    
    return FileResponse(path=pdf_path, filename=f"{family.name}_Property_Report.pdf", media_type="application/pdf")
