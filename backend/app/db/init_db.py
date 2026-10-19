from sqlalchemy.orm import Session
from app.db.session import engine, SessionLocal
from app.models import (
    Base,
    User,
    Role,
    Permission,
    UserRole,
    RolePermission,
    SystemSetting,
)
from app.core.rbac import PERMISSIONS, DEFAULT_ROLE_PERMISSIONS
from app.core.security import get_password_hash

def init_db(db: Session) -> None:
    # Create all tables
    Base.metadata.create_all(bind=engine)

    # 1. Seed Permissions
    existing_perms = {p.code: p for p in db.query(Permission).all()}
    for code, desc in PERMISSIONS.items():
        if code not in existing_perms:
            p = Permission(code=code, description=desc)
            db.add(p)
            existing_perms[code] = p
    db.commit()

    # 2. Seed Roles and map permissions
    existing_roles = {r.name: r for r in db.query(Role).all()}
    for role_name, perm_codes in DEFAULT_ROLE_PERMISSIONS.items():
        if role_name not in existing_roles:
            r = Role(name=role_name, description=f"{role_name} system role")
            db.add(r)
            db.flush()
            existing_roles[role_name] = r
        
        # Link permissions
        role = existing_roles[role_name]
        current_perm_ids = {rp.permission_id for rp in db.query(RolePermission).filter_by(role_id=role.id).all()}
        for code in perm_codes:
            perm = existing_perms.get(code)
            if perm and perm.id not in current_perm_ids:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))
    db.commit()

    # 3. Seed Users for each role
    demo_users = [
        ("admin@geosync.local", "Administrator", "System Administrator", "GeoSyncAdmin2026!"),
        ("officer@geosync.local", "Land-Record Officer", "Sarah Jenkins (Land Officer)", "GeoSyncOfficer2026!"),
        ("analyst@geosync.local", "GIS Analyst", "Marcus Chen (GIS Analyst)", "GeoSyncAnalyst2026!"),
        ("surveyor@geosync.local", "Surveyor", "David Kim (Cadastral Surveyor)", "GeoSyncSurveyor2026!"),
        ("viewer@geosync.local", "Read-Only Viewer", "Elena Rostova (Public Inquiries)", "GeoSyncViewer2026!"),
    ]

    for email, role_name, display_name, password in demo_users:
        user = db.query(User).filter_by(email=email).first()
        if not user:
            user = User(
                email=email,
                display_name=display_name,
                password_hash=get_password_hash(password),
                is_active=True,
            )
            db.add(user)
            db.flush()
            role = existing_roles.get(role_name)
            if role:
                db.add(UserRole(user_id=user.id, role_id=role.id))
    db.commit()

    # 4. Seed Default System Settings
    default_settings = {
        "geospatial.project_crs": {"value": "EPSG:4326", "label": "WGS 84 (Default interchange)"},
        "geospatial.measurement_crs": {"value": "EPSG:3857", "label": "WGS 84 / Pseudo-Mercator (Metric)"},
        "matching.weights": {
            "identifier_weight": 0.40,
            "address_weight": 0.30,
            "spatial_iou_weight": 0.30,
            "high_threshold": 0.85,
            "medium_threshold": 0.60
        },
        "system.upload_limits": {"max_file_size_mb": 50, "allowed_extensions": [".geojson", ".csv", ".zip", ".gpkg"]}
    }

    for key, val in default_settings.items():
        setting = db.query(SystemSetting).filter_by(key=key).first()
        if not setting:
            db.add(SystemSetting(key=key, value_json=val))
    db.commit()

if __name__ == "__main__":
    db = SessionLocal()
    try:
        init_db(db)
        print("GeoSync database initialized and baseline accounts seeded successfully.")
    finally:
        db.close()
