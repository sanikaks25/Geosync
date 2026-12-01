import re
from typing import Any, Dict, List, Optional, Tuple
from app.schemas.bhoomi import RtcDocumentData, FieldComparisonResult
from app.services.bhoomi.extractor import normalize_name

def normalize_survey_number(s: Optional[str]) -> str:
    if not s:
        return ""
    # Normalize "Sy. 45/1" -> "45/1", "Plot 05" -> "5"
    cleaned = re.sub(r"(?i)\b(?:survey|sy|no|plot|p)\b[.:#\s]*", "", s.strip())
    cleaned = re.sub(r"\s+", "", cleaned)
    # Strip leading zeros in numbers: "045" -> "45"
    parts = cleaned.split("/")
    norm_parts = [p.lstrip("0") or "0" if p.isdigit() else p for p in parts]
    return "/".join(norm_parts)

def compare_bhoomi_record(
    parcel_dict: Dict[str, Any],
    rtc: RtcDocumentData,
    tolerance_ratio: float = 0.05  # 5% tolerance
) -> Tuple[List[FieldComparisonResult], str, str]:
    """
    Deterministic field-by-field comparison between GeoSync parcel data and RTC extracted data.
    Returns: (field_results, overall_status, recommended_action)
    """
    results: List[FieldComparisonResult] = []
    has_mismatch = False
    has_incomplete = False
    match_count = 0

    # 1. Survey Number
    bhoomi_attrs = parcel_dict.get("bhoomi_attributes") or {}

    geo_survey = str(bhoomi_attrs.get("survey_number") or "").strip()
    rtc_survey = str(rtc.survey_number or "").strip()

    norm_geo_sy = normalize_survey_number(geo_survey)
    norm_rtc_sy = normalize_survey_number(rtc_survey)

    if not rtc_survey:
        status_value = "Missing in RTC"
        has_incomplete = True
    elif not geo_survey:
        status_value = "Missing in GeoSync"
        has_incomplete = True
    elif norm_geo_sy == norm_rtc_sy:
        status_value = "Match"
        match_count += 1
    else:
        status_value = "Mismatch"
        has_mismatch = True

    results.append(FieldComparisonResult(
        field="Survey Number",
        geosync_value=geo_survey or None,
        rtc_value=rtc_survey or None,
        status=status_value,
        rule="Compare the actual cadastral survey number, not the GeoSync parcel code.",
        explanation=(
            f"GeoSync survey number: {geo_survey or 'Not available'}; "
            f"RTC survey number: {rtc_survey or 'Not available'}."
        )
    ))

    # 2. Hissa Number
    rtc_hissa = str(rtc.hissa_number or "").strip()
    geo_hissa = str(bhoomi_attrs.get("hissa_number") or "").strip() or None

    if rtc_hissa and geo_hissa:
        if rtc_hissa.strip().lower() == geo_hissa.strip().lower():
            results.append(FieldComparisonResult(
                field="Hissa (Subdivision) Number",
                geosync_value=geo_hissa,
                rtc_value=rtc_hissa,
                status="Match",
                rule="Exact hissa / subdivision alphanumeric match.",
                explanation=f"Hissa subdivision '{geo_hissa}' matches between both records."
            ))
            match_count += 1
        else:
            results.append(FieldComparisonResult(
                field="Hissa (Subdivision) Number",
                geosync_value=geo_hissa,
                rtc_value=rtc_hissa,
                status="Mismatch",
                rule="Conflicting hissa subdivision identifiers.",
                explanation=f"GeoSync indicates subdivision '{geo_hissa}' while RTC specifies Hissa '{rtc_hissa}'."
            ))
            has_mismatch = True
    elif rtc_hissa and not geo_hissa:
        results.append(FieldComparisonResult(
            field="Hissa (Subdivision) Number",
            geosync_value="Not recorded in GeoSync code",
            rtc_value=rtc_hissa,
            status="Missing in GeoSync",
            rule="Hissa subdivision comparison requires both records.",
            explanation=f"RTC specifies subdivision Hissa '{rtc_hissa}', but GeoSync does not store a separate hissa."
        ))
    elif not rtc_hissa and geo_hissa:
        results.append(FieldComparisonResult(
            field="Hissa (Subdivision) Number",
            geosync_value=geo_hissa,
            rtc_value=None,
            status="Missing in RTC",
            rule="Hissa subdivision comparison requires both records.",
            explanation=f"GeoSync indicates hissa '{geo_hissa}', but RTC document does not specify a distinct hissa."
        ))

    # 3. Administrative Area
    geo_village = str(bhoomi_attrs.get("village") or "").strip()
    geo_hobli = str(bhoomi_attrs.get("hobli") or "").strip()
    geo_taluk = str(bhoomi_attrs.get("taluk") or "").strip()
    geo_district = str(bhoomi_attrs.get("district") or "").strip()

    rtc_village = str(rtc.village or "").strip()
    rtc_taluk = str(rtc.taluk or "").strip()
    rtc_district = str(rtc.district or "").strip()

    geo_location = ", ".join(
        value for value in [geo_village, geo_hobli, geo_taluk, geo_district] if value
    )
    rtc_location = ", ".join(
        value for value in [rtc_village, rtc_taluk, rtc_district] if value
    )

    location_fields = [
        ("Village", geo_village, rtc_village),
        ("Taluk", geo_taluk, rtc_taluk),
        ("District", geo_district, rtc_district),
    ]

    for field_name, geo_value, rtc_value in location_fields:
        if not geo_value and not rtc_value:
            continue

        if not rtc_value:
            field_status = "Missing in RTC"
            has_incomplete = True
        elif not geo_value:
            field_status = "Missing in GeoSync"
            has_incomplete = True
        elif normalize_name(geo_value) == normalize_name(rtc_value):
            field_status = "Match"
            match_count += 1
        else:
            field_status = "Mismatch"
            has_mismatch = True

        results.append(FieldComparisonResult(
            field=field_name,
            geosync_value=geo_value or None,
            rtc_value=rtc_value or None,
            status=field_status,
            rule=f"Compare the recorded {field_name.lower()} name in GeoSync and RTC.",
            explanation=(
                f"GeoSync {field_name.lower()}: {geo_value or 'Not available'}; "
                f"RTC {field_name.lower()}: {rtc_value or 'Not available'}."
            )
        ))

    if not any([geo_village, geo_hobli, geo_taluk, geo_district,
                rtc_village, rtc_taluk, rtc_district]):
        results.append(FieldComparisonResult(
            field="Village / Administrative Area",
            geosync_value=None,
            rtc_value=None,
            status="Incomplete",
            rule="Administrative location comparison requires location details.",
            explanation="Neither record contains usable administrative location details."
        ))
        has_incomplete = True

    # 4. Land Extent / Area
    geo_area_sqm = parcel_dict.get("reported_area") or parcel_dict.get("computed_area")
    rtc_area_sqm = rtc.extent_sqm
    rtc_raw_extent = rtc.extent_raw or (f"{rtc.extent_acres}A {rtc.extent_guntas}G" if rtc.extent_acres is not None else None)

    if geo_area_sqm is not None and rtc_area_sqm is not None:
        diff_sqm = abs(geo_area_sqm - rtc_area_sqm)
        diff_pct = (diff_sqm / max(rtc_area_sqm, 1.0)) * 100.0
        tol_pct = tolerance_ratio * 100.0

        geo_acres = round(geo_area_sqm / 4046.86, 3)
        rtc_acres = round(rtc_area_sqm / 4046.86, 3)

        if diff_pct <= tol_pct:
            results.append(FieldComparisonResult(
                field="Land Extent (Area)",
                geosync_value=f"{geo_area_sqm:,.1f} sq.m ({geo_acres} Acres)",
                rtc_value=f"{rtc_raw_extent} -> {rtc_area_sqm:,.1f} sq.m ({rtc_acres} Acres)",
                status="Match",
                rule=f"Area difference within ±{tol_pct:.1f}% tolerance (observed {diff_pct:.2f}%).",
                explanation=f"Land extents are consistent within allowable measurement tolerance: GeoSync {geo_area_sqm:,.1f} sq.m vs RTC {rtc_area_sqm:,.1f} sq.m."
            ))
            match_count += 1
        else:
            results.append(FieldComparisonResult(
                field="Land Extent (Area)",
                geosync_value=f"{geo_area_sqm:,.1f} sq.m ({geo_acres} Acres)",
                rtc_value=f"{rtc_raw_extent} -> {rtc_area_sqm:,.1f} sq.m ({rtc_acres} Acres)",
                status="Mismatch",
                rule=f"Area difference exceeds allowable tolerance of ±{tol_pct:.1f}% (observed {diff_pct:.1f}%).",
                explanation=f"Significant extent discrepancy: GeoSync record has {geo_area_sqm:,.1f} sq.m ({geo_acres} Ac), while RTC specifies {rtc_area_sqm:,.1f} sq.m ({rtc_acres} Ac). Discrepancy is {diff_pct:.1f}%."
            ))
            has_mismatch = True
    elif rtc_area_sqm is not None and geo_area_sqm is None:
        results.append(FieldComparisonResult(
            field="Land Extent (Area)",
            geosync_value=None,
            rtc_value=f"{rtc_raw_extent} ({rtc_area_sqm:,.1f} sq.m)",
            status="Missing in GeoSync",
            rule="Both records must have measurable area.",
            explanation="GeoSync parcel has no reported or computed area to compare."
        ))
        has_incomplete = True
    else:
        results.append(FieldComparisonResult(
            field="Land Extent (Area)",
            geosync_value=f"{geo_area_sqm:,.1f} sq.m" if geo_area_sqm else None,
            rtc_value=None,
            status="Missing in RTC",
            rule="RTC document must specify extent (Acres-Guntas).",
            explanation="RTC document did not specify a legible land extent."
        ))
        has_incomplete = True

    # 5. Land Classification / Use Type
    geo_use = parcel_dict.get("land_use") or ""
    rtc_class = rtc.land_classification or ""

    if geo_use and rtc_class:
        norm_geo = geo_use.lower()
        norm_rtc = rtc_class.lower()

        # Check semantic compatibility
        agri_terms = ["agricultural", "dry", "kushki", "wet", "tari", "garden", "bagayat", "crop"]
        urban_terms = ["residential", "commercial", "industrial", "mixed", "civic", "public"]

        geo_is_agri = any(t in norm_geo for t in agri_terms)
        rtc_is_agri = any(t in norm_rtc for t in agri_terms)

        if norm_geo in norm_rtc or norm_rtc in norm_geo or (geo_is_agri and rtc_is_agri):
            results.append(FieldComparisonResult(
                field="Land Classification / Use",
                geosync_value=geo_use,
                rtc_value=rtc_class,
                status="Match",
                rule="Semantic compatibility between urban land use and revenue classification.",
                explanation=f"Compatible classification: GeoSync use '{geo_use}' aligns with RTC classification '{rtc_class}'."
            ))
            match_count += 1
        elif (geo_is_agri and not rtc_is_agri) or (not geo_is_agri and rtc_is_agri):
            results.append(FieldComparisonResult(
                field="Land Classification / Use",
                geosync_value=geo_use,
                rtc_value=rtc_class,
                status="Needs review",
                rule="Potential agricultural-to-non-agricultural (NA) conversion indicator.",
                explanation=f"Classification divergence: GeoSync lists '{geo_use}' while RTC records '{rtc_class}'. Requires checking for non-agricultural (CLU/DC Conversion) order."
            ))
        else:
            results.append(FieldComparisonResult(
                field="Land Classification / Use",
                geosync_value=geo_use,
                rtc_value=rtc_class,
                status="Mismatch",
                rule="Conflicting land classification category.",
                explanation=f"Discrepancy: GeoSync lists '{geo_use}', but RTC specifies '{rtc_class}'."
            ))
    elif rtc_class:
        results.append(FieldComparisonResult(
            field="Land Classification / Use",
            geosync_value=None,
            rtc_value=rtc_class,
            status="Missing in GeoSync",
            rule="Land use record comparison.",
            explanation=f"RTC records classification '{rtc_class}', but GeoSync does not have land use specified."
        ))
    elif geo_use:
        results.append(FieldComparisonResult(
            field="Land Classification / Use",
            geosync_value=geo_use,
            rtc_value=None,
            status="Missing in RTC",
            rule="Land classification comparison.",
            explanation=f"GeoSync indicates '{geo_use}', but RTC document does not specify soil classification."
        ))

    # 6. Overall Status Determination
    # Strictly defensible statuses as specified in user prompt Section 4.D:
    # - MATCHED — DOCUMENT-BASED COMPARISON
    # - MISMATCH FOUND
    # - INCOMPLETE — NEEDS REVIEW
    # - SOURCE NOT AUTHENTICATED (applied to source metadata)
    # - OFFICIAL SOURCE VERIFIED (only if actual authorized live API check was performed)
    if has_mismatch:
        overall_status = "MISMATCH FOUND"
        recommended_action = (
            "Discrepancies were identified between the GeoSync parcel and the submitted RTC document. "
            "Please review conflicting field values, inspect whether a hissa subdivision occurred, "
            "or submit a change proposal in the Review Queue for field officer verification."
        )
    elif has_incomplete or match_count < 2:
        overall_status = "INCOMPLETE — NEEDS REVIEW"
        recommended_action = (
            "One or more essential fields could not be matched with high certainty. "
            "Inspect the extracted fields in the preview editor, verify the scan quality of the RTC document, "
            "or confirm the village and survey numbers before proceeding."
        )
    else:
        overall_status = "MATCHED — DOCUMENT-BASED COMPARISON"
        recommended_action = (
            "All available parcel identifiers and land extents correspond between the GeoSync record "
            "and the extracted RTC document. Recommended next step: Inspect cadastral spatial overlay "
            "and ensure any municipal property tax records are linked."
        )

    return results, overall_status, recommended_action
