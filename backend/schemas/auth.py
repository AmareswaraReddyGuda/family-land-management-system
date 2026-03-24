from pydantic import BaseModel, EmailStr
from uuid import UUID

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenPayload(BaseModel):
    sub: str | None = None

class LoginPhoneRequest(BaseModel):
    phone: str

class LoginEmailRequest(BaseModel):
    email: str

class VerifyOTPRequest(BaseModel):
    identifier: str # phone or email
    otp: str
    full_name: str | None = None

class GoogleLoginRequest(BaseModel):
    credential: str # OAuth JWT from Google

class UserResponse(BaseModel):
    id: UUID
    email: str | None = None
    phone: str | None = None
    full_name: str | None = None
    is_active: bool

    class Config:
        from_attributes = True
