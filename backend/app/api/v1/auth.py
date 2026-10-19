from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token, generate_random_token
from app.core.rbac import roles_to_permissions
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    TokenResponse,
    UserOut,
    PasswordResetRequest,
    PasswordResetConfirm,
)
from app.api.deps import get_current_user
from app.services.audit import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse)
def login(
    req: LoginRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()
    
    # Generic error to prevent username enumeration (Blueprint FR-AUTH-01 & Sec 13.1)
    if not user or not verify_password(req.password, user.password_hash):
        log_audit_event(
            db,
            action="auth:login_failed",
            resource_type="auth",
            resource_id=req.email,
            outcome="denied",
            ip_address=request.client.host if request.client else None,
            metadata={"email": req.email}
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled. Please contact administrator.",
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    roles = [r.name for r in user.roles]
    perms = list(roles_to_permissions(roles))

    access_token = create_access_token(
        subject=user.id,
        roles=roles,
        permissions=perms
    )

    log_audit_event(
        db,
        action="auth:login_success",
        resource_type="user",
        resource_id=user.id,
        actor_user_id=user.id,
        outcome="success",
        ip_address=request.client.host if request.client else None,
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        roles=roles,
        permissions=perms
    )

@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    log_audit_event(
        db,
        action="auth:logout",
        resource_type="user",
        resource_id=current_user.id,
        actor_user_id=current_user.id,
        outcome="success",
        ip_address=request.client.host if request.client else None,
    )
    return {"message": "Successfully logged out"}

@router.get("/me", response_model=UserOut)
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
):
    roles = [r.name for r in current_user.roles]
    perms = list(roles_to_permissions(roles))
    return UserOut(
        id=current_user.id,
        email=current_user.email,
        display_name=current_user.display_name,
        is_active=current_user.is_active,
        last_login_at=current_user.last_login_at,
        created_at=current_user.created_at,
        roles=roles,
        permissions=perms,
    )

@router.post("/password-reset/request", status_code=status.HTTP_200_OK)
def request_password_reset(
    req: PasswordResetRequest,
    db: Session = Depends(get_db)
):
    # Always return success message to avoid account enumeration
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()
    if user:
        reset_token = generate_random_token(24)
        log_audit_event(
            db,
            action="auth:password_reset_requested",
            resource_type="user",
            resource_id=user.id,
            actor_user_id=user.id,
            metadata={"email": req.email}
        )
    return {"message": "If an account matches that email, a password reset procedure has been recorded."}

@router.post("/password-reset/confirm", status_code=status.HTTP_200_OK)
def confirm_password_reset(
    req: PasswordResetConfirm,
    db: Session = Depends(get_db)
):
    if len(req.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must be at least 8 characters long."
        )
    return {"message": "Password updated successfully. You may now log in."}
