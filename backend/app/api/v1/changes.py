from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    ChangeProposal,
    Parcel,
    RecordVersion,
    User,
)
from app.schemas.governance import (
    ChangeProposalCreate,
    ChangeProposalDecision,
    ChangeProposalOut,
)
from app.db.spatial import geom_to_geojson_dict, parse_geometry_input, compute_bbox, compute_geodesic_area_sqm
from app.services.audit import log_audit_event

router = APIRouter(prefix="/change-proposals", tags=["Change Proposals"])

@router.get("", response_model=List[ChangeProposalOut])
def list_change_proposals(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    query = db.query(ChangeProposal)
    if status_filter:
        query = query.filter(ChangeProposal.status == status_filter)
    return query.order_by(ChangeProposal.submitted_at.desc()).all()

@router.post("", response_model=ChangeProposalOut, status_code=status.HTTP_201_CREATED)
def submit_change_proposal(
    req: ChangeProposalCreate,
    current_user: User = Depends(require_permission("change:submit")),
    db: Session = Depends(get_db)
):
    if req.canonical_type == "parcel":
        parcel = db.query(Parcel).filter_by(id=req.canonical_id).first()
        if not parcel:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target parcel not found")

    proposal = ChangeProposal(
        canonical_type=req.canonical_type,
        canonical_id=req.canonical_id,
        proposed_patch=req.proposed_patch,
        status="pending",
        submitted_by=current_user.id,
        rationale=req.rationale,
    )
    db.add(proposal)
    db.commit()
    db.refresh(proposal)

    log_audit_event(
        db,
        action="change:submit",
        resource_type="change_proposal",
        resource_id=proposal.id,
        actor_user_id=current_user.id,
        metadata={"target_id": req.canonical_id, "rationale": req.rationale}
    )

    return proposal

@router.post("/{id}/decision", response_model=ChangeProposalOut)
def decide_change_proposal(
    id: str,
    req: ChangeProposalDecision,
    current_user: User = Depends(require_permission("change:review")),
    db: Session = Depends(get_db)
):
    proposal = db.query(ChangeProposal).filter_by(id=id).first()
    if not proposal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change proposal not found")

    if proposal.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Proposal is already {proposal.status}"
        )

    proposal.status = req.decision
    proposal.reviewer_id = current_user.id
    proposal.decision_note = req.decision_note
    proposal.decided_at = datetime.now(timezone.utc)

    # If approved, apply the patch to the canonical parcel
    if req.decision == "approved" and proposal.canonical_type == "parcel":
        parcel = db.query(Parcel).filter_by(id=proposal.canonical_id).first()
        if parcel:
            patch = proposal.proposed_patch
            if "display_label" in patch:
                parcel.display_label = patch["display_label"]
            if "parcel_code" in patch:
                parcel.parcel_code = patch["parcel_code"]
            if "land_use" in patch:
                parcel.land_use = patch["land_use"]
            if "reported_area" in patch:
                parcel.reported_area = float(patch["reported_area"])
            if "status" in patch:
                parcel.status = patch["status"]
            if "geometry" in patch and patch["geometry"]:
                new_geom = parse_geometry_input(patch["geometry"])
                if new_geom:
                    parcel.geom = new_geom
                    b = compute_bbox(new_geom)
                    parcel.min_lon, parcel.min_lat, parcel.max_lon, parcel.max_lat = b[0], b[1], b[2], b[3]
                    parcel.computed_area = round(compute_geodesic_area_sqm(new_geom), 2)

            parcel.updated_at = datetime.now(timezone.utc)
            
            # Create snapshot version
            ver_count = db.query(RecordVersion).filter_by(canonical_id=parcel.id).count()
            ver = RecordVersion(
                canonical_type="parcel",
                canonical_id=parcel.id,
                version_number=ver_count + 1,
                snapshot={
                    "parcel_code": parcel.parcel_code,
                    "display_label": parcel.display_label,
                    "land_use": parcel.land_use,
                    "status": parcel.status,
                    "geometry": geom_to_geojson_dict(parcel.geom),
                },
                change_summary=f"Approved proposal {proposal.id}: {proposal.rationale}",
                changed_by=current_user.id,
            )
            db.add(ver)
            parcel.current_version_id = ver.id

    db.commit()
    db.refresh(proposal)

    log_audit_event(
        db,
        action=f"change:{req.decision}",
        resource_type="change_proposal",
        resource_id=proposal.id,
        actor_user_id=current_user.id,
        outcome=req.decision,
        metadata={"decision_note": req.decision_note}
    )

    return proposal
