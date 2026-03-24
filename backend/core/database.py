from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.core.config import settings

# Create standard SQLAlchemy engine using our configuration string
engine = create_engine(settings.DATABASE_URL)

# Configure the session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Declarative base for our ORM models (imported by models)
Base = declarative_base()

