from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional, Dict, Any
from backend.models.audit_log import AuditLog

def create_audit_log(
    db: Session,
    family_id: UUID,
    user_id: Optional[UUID],
    action: str,
    entity_type: str,
    entity_id: UUID,
    details: Optional[Dict[str, Any]] = None
) -> AuditLog:
    """
    Generalized service to create an immutable audit log entry.
    All actions inside a family boundary should theoretically trigger this.
    """
    log_entry = AuditLog(
        family_id=family_id,
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry
