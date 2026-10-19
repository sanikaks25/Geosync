from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

class LoginRequest(BaseModel):
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+$")
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    display_name: str
    roles: List[str]
    permissions: List[str]

class UserOut(BaseModel):
    id: str
    email: str
    display_name: str
    is_active: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime
    roles: List[str] = []
    permissions: List[str] = []

    class Config:
        from_attributes = True

class UserCreate(BaseModel):
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+$")
    password: str
    display_name: str
    roles: List[str] = ["Read-Only Viewer"]

class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    is_active: Optional[bool] = None
    roles: Optional[List[str]] = None
    password: Optional[str] = None

class PasswordResetRequest(BaseModel):
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+$")

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str
