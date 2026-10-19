from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session
from shapely.geometry.base import BaseGeometry
import re

from app.models import (
    SourceFeature,
    MatchCandidate,
    QualityIssue,
    ProcessingJob,
    SystemSetting,
)
from app.db.spatial import compute_geodesic_area_sqm
from app.services.geospatial.validator import check_spatial_overlap

def tokenize_address(address: Optional[str]) -> set[str]:
    if not address:
        return set()
    cleaned = re.sub(r"[^\w\s]", " ", address.lower())
    stop_words = {"st", "street", "road", "rd", "ave", "avenue", "lane", "ln", "ward", "plot", "no"}
    return {w for w in cleaned.split() if len(w) > 1 and w not in stop_words}

def compute_jaccard_similarity(set1: set, set2: set) -> float:
    if not set1 or not set2:
        return 0.0
    intersection = len(set1.intersection(set2))
    union = len(set1.union(set2))
    return round(intersection / max(union, 1), 3)

def evaluate_match_candidate(
    left_feat: SourceFeature,
    right_feat: SourceFeature,
    weights: Dict[str, float]
) -> Optional[Dict[str, Any]]:
    if left_feat.id == right_feat.id:
        return None
    
    left_attrs = left_feat.attributes or {}
    right_attrs = right_feat.attributes or {}
    
    # 1. Identifier Match (Exact or normalized)
    id1 = str(left_feat.source_feature_key or left_attrs.get("parcel_code") or "").strip().lower()
    id2 = str(right_feat.source_feature_key or right_attrs.get("parcel_code") or "").strip().lower()
    
    id_score = 0.0
    id_evidence = "mismatch"
    if id1 and id2:
        if id1 == id2:
            id_score = 1.0
            id_evidence = "exact_match"
        elif id1 in id2 or id2 in id1:
            id_score = 0.7
            id_evidence = "partial_id_match"
    else:
        id_evidence = "missing_identifier"

    # 2. Address / Token Similarity
    addr1 = str(left_attrs.get("address") or left_attrs.get("site_address") or "")
    addr2 = str(right_attrs.get("address") or right_attrs.get("site_address") or "")
    tokens1 = tokenize_address(addr1)
    tokens2 = tokenize_address(addr2)
    address_score = compute_jaccard_similarity(tokens1, tokens2)

    # 3. Spatial Intersection & Overlap
    spatial_score = 0.0
    spatial_evidence = "no_spatial_relation"
    overlap_info = None

    if left_feat.geom is not None and right_feat.geom is not None:
        try:
            g1: BaseGeometry = left_feat.geom
            g2: BaseGeometry = right_feat.geom
            
            if g1.intersects(g2):
                overlap = check_spatial_overlap(g1, g2)
                if overlap:
                    overlap_info = overlap
                    iou = overlap["iou"]
                    spatial_score = min(1.0, iou * 1.5)  # scale IoU
                    spatial_evidence = f"overlap_iou_{iou}"
                else:
                    spatial_score = 0.3
                    spatial_evidence = "touches_or_boundary_intersection"
            else:
                # Check centroid distance
                c1 = g1.centroid
                c2 = g2.centroid
                dist = c1.distance(c2)
                if dist < 0.0005:  # within ~50 meters in lat/lon
                    spatial_score = 0.4
                    spatial_evidence = f"centroid_proximity_deg_{dist:.6f}"
        except Exception:
            pass

    # 4. Weighted Score Calculation
    w_id = weights.get("identifier_weight", 0.40)
    w_addr = weights.get("address_weight", 0.30)
    w_geo = weights.get("spatial_iou_weight", 0.30)

    total_score = round((id_score * w_id) + (address_score * w_addr) + (spatial_score * w_geo), 3)

    high_thresh = weights.get("high_threshold", 0.80)
    med_thresh = weights.get("medium_threshold", 0.50)

    if total_score < med_thresh and id_score == 0.0 and spatial_score == 0.0:
        return None  # Ignore candidates with virtually no correlation

    score_band = "low"
    if total_score >= high_thresh:
        score_band = "high"
    elif total_score >= med_thresh:
        score_band = "medium"

    return {
        "score": total_score,
        "score_band": score_band,
        "evidence": {
            "identifier": {"score": id_score, "evidence": id_evidence, "left_id": id1, "right_id": id2},
            "address": {"score": address_score, "left_address": addr1, "right_address": addr2},
            "spatial": {"score": spatial_score, "evidence": spatial_evidence, "overlap_info": overlap_info},
            "explanation": f"Candidate similarity score {int(total_score*100)}% ({score_band} confidence). Reason: {id_evidence}, {spatial_evidence}."
        }
    }

def run_candidate_matching_job(
    db: Session,
    dataset_version_id: Optional[str] = None,
    created_by: Optional[str] = None
) -> int:
    """
    Scans source features and generates explainable MatchCandidate records.
    Never merges records automatically.
    """
    # Fetch weights from system settings if available
    weights_setting = db.query(SystemSetting).filter_by(key="matching.weights").first()
    weights = weights_setting.value_json if weights_setting else {
        "identifier_weight": 0.40,
        "address_weight": 0.30,
        "spatial_iou_weight": 0.30,
        "high_threshold": 0.80,
        "medium_threshold": 0.50
    }

    query = db.query(SourceFeature)
    if dataset_version_id:
        query = query.filter_by(dataset_version_id=dataset_version_id)
    features = query.limit(500).all()

    candidates_created = 0
    num_features = len(features)

    for i in range(num_features):
        for j in range(i + 1, num_features):
            left = features[i]
            right = features[j]
            
            # Avoid matching features from the same dataset if they have different IDs unless spatial overlap exists
            if left.dataset_version_id == right.dataset_version_id and left.source_feature_key != right.source_feature_key:
                # Check spatial overlap only
                if left.geom is None or right.geom is None or not left.geom.intersects(right.geom):
                    continue

            eval_res = evaluate_match_candidate(left, right, weights)
            if eval_res:
                # Check if pair already exists
                existing = db.query(MatchCandidate).filter(
                    ((MatchCandidate.left_source_feature_id == left.id) & (MatchCandidate.right_source_feature_id == right.id)) |
                    ((MatchCandidate.left_source_feature_id == right.id) & (MatchCandidate.right_source_feature_id == left.id))
                ).first()

                if not existing:
                    candidate = MatchCandidate(
                        left_source_feature_id=left.id,
                        right_source_feature_id=right.id,
                        score=eval_res["score"],
                        score_band=eval_res["score_band"],
                        evidence=eval_res["evidence"],
                        rules_version="v1.0",
                        status="pending",
                    )
                    db.add(candidate)
                    candidates_created += 1

    db.commit()
    return candidates_created
