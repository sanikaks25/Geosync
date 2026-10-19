import hashlib
from typing import Any, Dict, Optional
from sqlalchemy.orm import Session
from app.models.governance import AuditEvent

def log_audit_event(
    db: Session,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    actor_user_id: Optional[str] = None,
    outcome: str = "success",
    request_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> AuditEvent:
    # Hash or redact IP for privacy (Blueprint Section 13.1)
    ip_hash = None
    if ip_address:
        ip_hash = hashlib.sha256(ip_address.encode("utf-8")).hexdigest()[:16]
    
    # Redact sensitive keys if present in metadata
    sanitized_metadata = None
    if metadata:
        sanitized_metadata = {}
        for k, v in metadata.items():
            if any(secret_term in k.lower() for secret_term in ["password", "secret", "token", "hash", "key"]):
                sanitized_metadata[k] = "[REDACTED]"
            else:
                sanitized_metadata[k] = v

    event = AuditEvent(
        actor_user_id=actor_user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome=outcome,
        request_id=request_id,
        ip_hash_or_redacted=ip_hash,
        metadata_json=sanitized_metadata,
    )
    db.add(event)
    try:
        db.commit()
    except Exception:
        db.rollback()
    return event
