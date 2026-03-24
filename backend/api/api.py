from fastapi import APIRouter

# Import specialized routers (we will build these in upcoming phases)
from backend.api.routers import auth, families

api_router = APIRouter()

# Example router registrations
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(families.router, prefix="/families", tags=["Families"])
from backend.api.routers import lands
api_router.include_router(lands.router, prefix="/lands", tags=["Lands"])
from backend.api.routers import audit_logs
api_router.include_router(audit_logs.router, prefix="/audit-logs", tags=["Audit"])
from backend.api.routers import users
api_router.include_router(users.router, prefix="/users", tags=["Users"])
