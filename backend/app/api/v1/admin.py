from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    User,
    Role,
    UserRole,
    AuditEvent,
    SystemSetting,
)
from app.schemas.auth import UserOut, UserCreate, UserUpdate
from app.schemas.governance import AuditEventOut, SystemSettingOut
from app.core.security import get_password_hash
from app.core.rbac import roles_to_permissions
from app.services.audit import log_audit_event

router = APIRouter(prefix="/admin", tags=["Administration"])

@router.get("/users", response_model=List[UserOut])
def list_users(
    current_user: User = Depends(require_permission("user:manage")),
    db: Session = Depends(get_db)
):
    users = db.query(User).all()
    out = []
    for u in users:
        roles = [r.name for r in u.roles]
        perms = list(roles_to_permissions(roles))
        out.append(UserOut(
            id=u.id,
            email=u.email,
            display_name=u.display_name,
            is_active=u.is_active,
            last_login_at=u.last_login_at,
            created_at=u.created_at,
            roles=roles,
            permissions=perms,
        ))
    return out

@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    req: UserCreate,
    current_user: User = Depends(require_permission("user:manage")),
    db: Session = Depends(get_db)
):
    existing = db.query(User).filter_by(email=req.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A user with this email already exists")

    new_user = User(
        email=req.email.lower().strip(),
        display_name=req.display_name,
        password_hash=get_password_hash(req.password),
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    for role_name in req.roles:
        role = db.query(Role).filter_by(name=role_name).first()
        if role:
            db.add(UserRole(user_id=new_user.id, role_id=role.id))

    db.commit()
    db.refresh(new_user)

    log_audit_event(
        db,
        action="admin:user_created",
        resource_type="user",
        resource_id=new_user.id,
        actor_user_id=current_user.id,
        metadata={"email": new_user.email, "roles": req.roles}
    )

    roles = [r.name for r in new_user.roles]
    perms = list(roles_to_permissions(roles))
    return UserOut(
        id=new_user.id,
        email=new_user.email,
        display_name=new_user.display_name,
        is_active=new_user.is_active,
        last_login_at=new_user.last_login_at,
        created_at=new_user.created_at,
        roles=roles,
        permissions=perms,
    )

@router.patch("/users/{id}", response_model=UserOut)
def update_user(
    id: str,
    req: UserUpdate,
    current_user: User = Depends(require_permission("user:manage")),
    db: Session = Depends(get_db)
):
    target_user = db.query(User).filter_by(id=id).first()
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if req.display_name is not None:
        target_user.display_name = req.display_name
    if req.is_active is not None:
        target_user.is_active = req.is_active
    if req.password:
        target_user.password_hash = get_password_hash(req.password)

    if req.roles is not None:
        # Clear existing and reassign
        db.query(UserRole).filter_by(user_id=target_user.id).delete()
        for r_name in req.roles:
            role = db.query(Role).filter_by(name=r_name).first()
            if role:
                db.add(UserRole(user_id=target_user.id, role_id=role.id))

    db.commit()
    db.refresh(target_user)

    log_audit_event(
        db,
        action="admin:user_updated",
        resource_type="user",
        resource_id=target_user.id,
        actor_user_id=current_user.id,
        metadata={"roles": req.roles, "is_active": req.is_active}
    )

    roles = [r.name for r in target_user.roles]
    perms = list(roles_to_permissions(roles))
    return UserOut(
        id=target_user.id,
        email=target_user.email,
        display_name=target_user.display_name,
        is_active=target_user.is_active,
        last_login_at=target_user.last_login_at,
        created_at=target_user.created_at,
        roles=roles,
        permissions=perms,
    )

@router.get("/audit-events", response_model=List[AuditEventOut])
def list_audit_events(
    action: Optional[str] = Query(None),
    resource_type: Optional[str] = Query(None),
    outcome: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_permission("audit:view")),
    db: Session = Depends(get_db)
):
    query = db.query(AuditEvent)
    if action:
        query = query.filter(AuditEvent.action == action)
    if resource_type:
        query = query.filter(AuditEvent.resource_type == resource_type)
    if outcome:
        query = query.filter(AuditEvent.outcome == outcome)

    return query.order_by(AuditEvent.created_at.desc()).limit(limit).all()

@router.get("/settings", response_model=List[SystemSettingOut])
def list_system_settings(
    current_user: User = Depends(require_permission("system:configure")),
    db: Session = Depends(get_db)
):
    return db.query(SystemSetting).all()

@router.post("/settings", response_model=SystemSettingOut)
def update_system_setting(
    setting_in: SystemSettingOut,
    current_user: User = Depends(require_permission("system:configure")),
    db: Session = Depends(get_db)
):
    setting = db.query(SystemSetting).filter_by(key=setting_in.key).first()
    if not setting:
        setting = SystemSetting(key=setting_in.key, value_json=setting_in.value_json, updated_by=current_user.id)
        db.add(setting)
    else:
        setting.value_json = setting_in.value_json
        setting.updated_by = current_user.id

    db.commit()
    db.refresh(setting)

    log_audit_event(
        db,
        action="admin:setting_updated",
        resource_type="system_setting",
        resource_id=setting.key,
        actor_user_id=current_user.id,
        metadata={"key": setting.key}
    )

    return setting
