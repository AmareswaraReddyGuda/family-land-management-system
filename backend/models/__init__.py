from backend.core.database import Base
from backend.models.user import User
from backend.models.family import Family
from backend.models.family_membership import FamilyMembership
from backend.models.invite_link import InviteLink
from backend.models.land import Land, Document
from backend.models.land_ownership import LandOwnership
from backend.models.audit_log import AuditLog

# This file imports all models to make sure Alembic can discover them
__all__ = [
    "Base",
    "User",
    "Family",
    "FamilyMembership",
    "InviteLink",
    "Land",
    "LandOwnership",
    "Document",
    "AuditLog"
]
