from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.session import get_db
from app.core.config import settings

router = APIRouter()

@router.get("/health/live", status_code=status.HTTP_200_OK)
def health_live():
    """Liveness probe: minimal response indicating process is up."""
    return {"status": "alive", "version": settings.VERSION}

@router.get("/health/ready", status_code=status.HTTP_200_OK)
def health_ready(db: Session = Depends(get_db)):
    """Readiness probe: checks database and storage availability without leaking secrets."""
    checks = {"database": "ok", "storage": "ok"}
    try:
        db.execute(text("SELECT 1"))
    except Exception as e:
        checks["database"] = "failed"
    
    if not settings.STORAGE_DIR.exists():
        checks["storage"] = "missing_directory"

    is_ready = checks["database"] == "ok" and checks["storage"] == "ok"
    return {
        "status": "ready" if is_ready else "degraded",
        "environment": settings.ENVIRONMENT,
        "checks": checks,
    }
