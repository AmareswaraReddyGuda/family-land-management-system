import uuid
import secrets
import time
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

from backend.api.deps import SessionDep, CurrentUser
from backend.schemas.auth import (
    LoginPhoneRequest, 
    LoginEmailRequest, 
    VerifyOTPRequest, 
    GoogleLoginRequest,
    Token, 
    UserResponse
)
from pydantic import BaseModel
from backend.models.user import User
from backend.services.auth import create_access_token
from backend.core.config import settings

router = APIRouter()

# In-memory OTP storage mapping identifier -> {"otp": str, "expires": float}
fake_otp_db = {}
OTP_EXPIRY_SECONDS = 300 # 5 minutes

def generate_and_store_otp(identifier: str) -> str:
    """Generates a random 6-digit OTP and stores it."""
    # Generate 6 digit OTP securely
    otp_code = str(secrets.randbelow(1000000)).zfill(6)
    
    # Store with expiration
    fake_otp_db[identifier] = {
        "otp": otp_code,
        "expires": time.time() + OTP_EXPIRY_SECONDS
    }
    
    # User Required: Print to terminal and local file
    try:
        with open("backend/latest_otp.txt", "w") as f:
            f.write(f"OTP FOR {identifier}: {otp_code}")
    except Exception:
        pass
        
    print(f"\n{'='*40}")
    print(f"[AUTH] NEW OTP GENERATED for {identifier}")
    print(f"[CODE] {otp_code} (Also saved to backend/latest_otp.txt)")
    print(f"{'='*40}\n")
    
    return otp_code

from backend.services.sms_service import send_real_sms_otp

@router.post("/login-phone", status_code=status.HTTP_200_OK)
def send_phone_otp(request: LoginPhoneRequest) -> Any:
    """Mobile Login OTP Generation (Real SMS Twilio)"""
    otp = generate_and_store_otp(request.phone)
    
    success = send_real_sms_otp(request.phone, otp)
    if success:
        return {"msg": "Secure OTP sent successfully to your mobile phone."}
    else:
        return {"msg": "Twilio not configured. Check backend terminal for OTP.", "simulated_otp": otp}

from backend.services.email_service import send_real_email_otp

@router.post("/login-email", status_code=status.HTTP_200_OK)
def send_email_otp(request: LoginEmailRequest) -> Any:
    """Email Login OTP Generation (Real SMTP)"""
    otp = generate_and_store_otp(request.email)
    
    # Dispatch real email
    success = send_real_email_otp(request.email, otp)
    
    if success:
        return {"msg": "Secure OTP sent successfully to your email inbox."}
    else:
        # Fallback for local development when SMTP environment variables are unconfigured
        return {"msg": "SMTP not configured. Check backend terminal for OTP.", "simulated_otp": otp}

class PrecheckRequest(BaseModel):
    identifier: str

@router.post("/pre-check", status_code=status.HTTP_200_OK)
def pre_check_user(request: PrecheckRequest, db: SessionDep) -> Any:
    """Check if an email/phone already has an account to toggle Name field."""
    is_email = "@" in request.identifier
    
    if is_email:
        user = db.query(User).filter(User.email == request.identifier).first()
    else:
        user = db.query(User).filter(User.phone == request.identifier).first()
        
    if user:
        return {"exists": True, "name": user.full_name}
    return {"exists": False, "name": None}

@router.post("/verify-otp", response_model=Token)
def verify_otp(request: VerifyOTPRequest, db: SessionDep) -> Any:
    """
    Verifies the OTP (Mobile or Email) and issues a JWT token.
    Passwordless Auto-Registration applies.
    """
    record = fake_otp_db.get(request.identifier)
    
    if not record:
        raise HTTPException(status_code=400, detail="OTP not requested or expired")
        
    if time.time() > record["expires"]:
        fake_otp_db.pop(request.identifier, None)
        raise HTTPException(status_code=400, detail="OTP has expired")
        
    if record["otp"] != request.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    # OTP is valid, figure out if this is an email or phone
    is_email = "@" in request.identifier
    
    if is_email:
        user = db.query(User).filter(User.email == request.identifier).first()
    else:
        user = db.query(User).filter(User.phone == request.identifier).first()
        
    if not user:
        # Auto-Registration workflow
        user = User()
        if is_email:
            user.email = request.identifier
        else:
            user.phone = request.identifier
            
        if request.full_name:
            user.full_name = request.full_name
            
        db.add(user)
        db.commit()
        db.refresh(user)
        
    # Clear OTP
    fake_otp_db.pop(request.identifier, None)
    
    # Generate internal JWT
    access_token = create_access_token(subject=str(user.id))
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
    }

@router.post("/google-login", response_model=Token)
def google_login(request: GoogleLoginRequest, db: SessionDep) -> Any:
    """
    Verifies a Google OAuth JWT and issues an internal JWT token.
    """
    try:
        # Specify the CLIENT_ID of the app that accesses the backend in production:
        # For local dev without a hardcoded client ID, we skip audience verification 
        # (Though in prod, you MUST verify audience).
        idinfo = id_token.verify_oauth2_token(
            request.credential, 
            google_requests.Request()
        )

        email = idinfo.get("email")
        if not email:
            raise HTTPException(status_code=400, detail="Google token missing email")

        # Fetch or Create User via Email
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user_name = idinfo.get("name")
            user = User(email=email, full_name=user_name)
            db.add(user)
            db.commit()
            db.refresh(user)

        # Issue Internal JWT
        access_token = create_access_token(subject=str(user.id))
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
        }

    except ValueError as e:
        # Invalid token
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: CurrentUser) -> Any:
    """Get current user context."""
    return current_user
