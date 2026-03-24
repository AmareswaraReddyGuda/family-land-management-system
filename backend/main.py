from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.core.config import settings
from backend.api.api import api_router

from backend.core.database import engine
from backend.models import Base

def create_app() -> FastAPI:
    """
    Factory constructing the core FastAPI application.
    """
    # Create DB tables
    Base.metadata.create_all(bind=engine)
    
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version=settings.VERSION,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        description="SaaS Family Members Land Management System API"
    )

    # Secure Cross-Origin Resource Sharing
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173", 
            "http://localhost:5174", 
            "http://localhost:5175", 
            "http://localhost:5176",
            "http://localhost:5177",
            "http://localhost:5178",
            "http://127.0.0.1:5173",
            "http://localhost"
        ], # Explicitly declare local Vite instances
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Attach all module routers
    app.include_router(api_router, prefix=settings.API_V1_STR)

    @app.get("/health", tags=["System"])
    def health_check():
        return {"status": "ok", "message": "API is operational"}

    return app

app = create_app()
