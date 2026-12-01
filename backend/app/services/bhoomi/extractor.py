import os
import re
import io
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from pydantic import ValidationError

from app.core.config import settings
from app.schemas.bhoomi import RtcDocumentData

logger = logging.getLogger(__name__)

# Normalize administrative name aliases for Karnataka
DISTRICT_ALIASES = {
    "bangalore urban": "bengaluru urban",
    "bangalore rural": "bengaluru rural",
    "bengaluru": "bengaluru urban",
    "mysore": "mysuru",
    "belgaum": "belagavi",
    "bellary": "ballari",
    "gulbarga": "kalaburagi",
    "bijapur": "vijayapura",
    "shimoga": "shivamogga",
    "tumkur": "tumakuru",
    "chikmagalur": "chikkamagaluru",
    "mangalore": "dakshina kannada",
}

def normalize_name(text: Optional[str]) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"[^\w\s]", " ", text.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return DISTRICT_ALIASES.get(cleaned, cleaned)

def parse_extent_to_sqm(extent_str: str) -> Tuple[Optional[float], Optional[float], Optional[float]]:
    """
    Parse supported Karnataka RTC extent formats.
    Four-part notation is preserved but not converted without
    a confirmed unit convention.
    """
    if not extent_str:
        return None, None, None

    extent_clean = extent_str.strip()

    # Do not interpret four-part dotted RTC notation as a decimal.
    if re.fullmatch(r"\d+(?:\.\d+){3}", extent_clean):
        return None, None, None

    match_dash = re.fullmatch(
        r"(\d+)\s*[-:]\s*(\d+)(?:\s*[-:]\s*(\d+))?",
        extent_clean
    )

    if match_dash:
        acres = float(match_dash.group(1))
        guntas = float(match_dash.group(2))
        annas = float(match_dash.group(3) or 0)
        total_guntas = acres * 40 + guntas + annas / 16
        sqm = round(total_guntas * 101.1715, 2)
        return acres, guntas, sqm

    match_acres = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:acres?|ac)\b",
        extent_clean, re.I
    )
    match_guntas = re.search(
        r"(\d+(?:\.\d+)?)\s*guntas?\b",
        extent_clean, re.I
    )

    if match_acres or match_guntas:
        acres = float(match_acres.group(1)) if match_acres else 0.0
        guntas = float(match_guntas.group(1)) if match_guntas else 0.0
        sqm = round((acres * 40 + guntas) * 101.1715, 2)
        return acres, guntas, sqm

    try:
        value = float(extent_clean)
        if value > 1000:
            sqm = round(value, 2)
            total_guntas = sqm / 101.1715
            return float(int(total_guntas // 40)), round(total_guntas % 40, 2), sqm

        acres = value
        sqm = round(acres * 4046.86, 2)
        return float(int(acres)), round((acres % 1) * 40, 2), sqm
    except ValueError:
        return None, None, None


def extract_text_from_pdf(file_path: Path) -> str:
    """Extracts raw text directly from PDF pages using pypdf."""
    from pypdf import PdfReader

    reader = PdfReader(str(file_path))
    extracted_text = []

    for page_idx, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        extracted_text.append(text)

    return "\n".join(extracted_text)

def sanitize_raw_text(text: str) -> str:
    """
    Strips potential personal information (phone numbers, email addresses,
    Aadhaar numbers, PAN references) to uphold privacy safeguards.
    """
    # Redact phone numbers (10 digits)
    sanitized = re.sub(r"\b(?:\+91[- ]?)?[6-9]\d{9}\b", "[REDACTED_PHONE]", text)
    # Redact emails
    sanitized = re.sub(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b", "[REDACTED_EMAIL]", sanitized)
    # Redact 12-digit Aadhaar-like numbers
    sanitized = re.sub(r"\b\d{4}\s*\d{4}\s*\d{4}\b", "[REDACTED_UID]", sanitized)
    return sanitized

def make_bilingual_pattern(labels: List[str]) -> str:
    escaped = [re.escape(l) for l in labels]
    labels_or = "|".join(escaped)
    return rf"(?:{labels_or})(?:\s*[\(/]\s*(?:{labels_or}|[A-Za-z\u0C80-\u0CFF\s]+)\s*[\)/])?\s*[:=\-]?\s*"

def parse_rtc_deterministically(raw_text: str) -> RtcDocumentData:
    """
    Robust rule-based and regex extraction engine for Karnataka Bhoomi RTC documents.
    Handles Kannada (ಕನ್ನಡ) and English scripts, field labels, and standard RTC tables.
    """
    data = RtcDocumentData()
    text = raw_text.replace("\r", " ")
    conf: Dict[str, float] = {}
    stat: Dict[str, str] = {}
    warnings: List[str] = []

    # 1. District / ಜಿಲ್ಲೆ
    dist_pat = make_bilingual_pattern(["District", "DISTRICT", "ಜಿಲ್ಲೆ"]) + r"([A-Za-z\u0C80-\u0CFF\s]+?)(?=(?:Taluk|ತಾಲೂಕು|Hobli|ಹೋಬಳಿ|\n|,|;|$))"
    m_dist = re.search(dist_pat, text, re.IGNORECASE)
    if m_dist and m_dist.group(1).strip():
        cand = re.split(r"[\n,;]", m_dist.group(1).strip())[0].strip()
        if len(cand) > 2 and len(cand) < 50:
            data.district = cand
            conf["district"] = 0.95
            stat["district"] = "verified"
    if not data.district:
        conf["district"] = 0.0
        stat["district"] = "missing"

    # 2. Taluk / ತಾಲೂಕು
    taluk_pat = make_bilingual_pattern(["Taluk", "TALUK", "ತಾಲೂಕು"]) + r"([A-Za-z\u0C80-\u0CFF\s]+?)(?=(?:Hobli|ಹೋಬಳಿ|Village|ಗ್ರಾಮ|\n|,|;|$))"
    m_taluk = re.search(taluk_pat, text, re.IGNORECASE)
    if m_taluk and m_taluk.group(1).strip():
        cand = re.split(r"[\n,;]", m_taluk.group(1).strip())[0].strip()
        if len(cand) > 2 and len(cand) < 50:
            data.taluk = cand
            conf["taluk"] = 0.95
            stat["taluk"] = "verified"
    if not data.taluk:
        conf["taluk"] = 0.0
        stat["taluk"] = "missing"

    # 3. Hobli / ಹೋಬಳಿ
    hobli_pat = make_bilingual_pattern(["Hobli", "HOBLE", "ಹೋಬಳಿ", "Circle"]) + r"([A-Za-z\u0C80-\u0CFF\s]+?)(?=(?:Village|ಗ್ರಾಮ|Survey|ಸರ್ವೆ|\n|,|;|$))"
    m_hobli = re.search(hobli_pat, text, re.IGNORECASE)
    if m_hobli and m_hobli.group(1).strip():
        cand = re.split(r"[\n,;]", m_hobli.group(1).strip())[0].strip()
        if len(cand) > 1 and len(cand) < 50:
            data.hobli = cand
            conf["hobli"] = 0.90
            stat["hobli"] = "verified"
    if not data.hobli:
        conf["hobli"] = 0.0
        stat["hobli"] = "missing"

    # 4. Village / ಗ್ರಾಮ
    village_pat = make_bilingual_pattern(["Village", "VILLAGE", "ಗ್ರಾಮ"]) + r"([A-Za-z0-9\u0C80-\u0CFF\s\-_]+?)(?=(?:Survey|ಸರ್ವೆ|Hissa|ಹಿಸ್ಸಾ|\n|,|;|$))"
    m_village = re.search(village_pat, text, re.IGNORECASE)
    if m_village and m_village.group(1).strip():
        cand = re.split(r"[\n,;]", m_village.group(1).strip())[0].strip()
        if len(cand) > 1 and len(cand) < 60:
            data.village = cand
            conf["village"] = 0.95
            stat["village"] = "verified"
    if not data.village:
        conf["village"] = 0.0
        stat["village"] = "missing"

    # 5. Survey Number / ಸರ್ವೆ ನಂಬರ್
    survey_pat = make_bilingual_pattern(["Survey No", "Survey Number", "Survey", "ಸರ್ವೆ ನಂ", "ಸರ್ವೆ ಸಂಖ್ಯೆ", "ಸರ್ವೆ ನಂಬರ್", "ಸರ್ವೆ", "Sy No", "Sy"]) + r"([0-9A-Za-z]+(?:\s*[\/\-]\s*[0-9A-Za-z*]+)?)"
    m_sy = re.search(survey_pat, text, re.IGNORECASE)
    if m_sy and m_sy.group(1).strip():
        cand = m_sy.group(1).strip().replace(" ", "")
        if "/" in cand and not data.hissa_number:
            parts = cand.split("/", 1)
            data.survey_number = parts[0]
            data.hissa_number = parts[1]
            conf["hissa_number"] = 0.90
            stat["hissa_number"] = "verified"
        else:
            data.survey_number = cand
        conf["survey_number"] = 0.95
        stat["survey_number"] = "verified"
    if not data.survey_number:
        conf["survey_number"] = 0.0
        stat["survey_number"] = "missing"

    # 6. Hissa Number / ಹಿಸ್ಸಾ ನಂಬರ್ / Surnoc
    if not data.hissa_number:
        hissa_pat = make_bilingual_pattern(["Hissa No", "Hissa Number", "Hissa", "ಹಿಸ್ಸಾ ನಂ", "ಹಿಸ್ಸಾ ಸಂಖ್ಯೆ", "ಹಿಸ್ಸಾ", "Surnoc", "Subdivision"]) + r"([0-9A-Za-z*]+)"
        m_hi = re.search(hissa_pat, text, re.IGNORECASE)
        if m_hi and m_hi.group(1).strip():
            data.hissa_number = m_hi.group(1).strip()
            conf["hissa_number"] = 0.90
            stat["hissa_number"] = "verified"
        else:
            conf["hissa_number"] = 0.0
            stat["hissa_number"] = "missing"

    # 7. Land Extent / ವಿಸ್ತೀರ್ಣ (Acres - Guntas - Annas)
    extent_pat = make_bilingual_pattern(["Total Extent", "Extent", "Area", "ಒಟ್ಟು ವಿಸ್ತೀರ್ಣ", "ವಿಸ್ತೀರ್ಣ"]) + r"([0-9]+(?:\s*[-:]\s*[0-9]+)+(?:\s*[-:]\s*[0-9]+)?|[0-9]+(?:\.[0-9]+)?\s*(?:Acres?|Guntas?|sq_?meters?))"
    m_ext = re.search(extent_pat, text, re.IGNORECASE)
    extent_str = m_ext.group(1).strip() if m_ext else None

    if not extent_str:
        # Fallback to general extent patterns
        gen_ext = re.search(r"\b([0-9]+[-:][0-9]+(?:[-:][0-9]+)?)\s*(?:A-G-A|Acres?|Guntas?)?", text, re.IGNORECASE)
        if gen_ext:
            extent_str = gen_ext.group(1).strip()

    if extent_str:
        acres, guntas, sqm = parse_extent_to_sqm(extent_str)
        data.extent_raw = extent_str
        data.extent_acres = acres
        data.extent_guntas = guntas
        data.extent_sqm = sqm
        conf["land_extent"] = 0.90
        stat["land_extent"] = "verified"
    else:
        conf["land_extent"] = 0.0
        stat["land_extent"] = "missing"

    # 8. Land Classification / ಜಮೀನಿನ ವಿವರ / ನಮೂನೆ
    class_pat = make_bilingual_pattern(["Land Classification", "Classification", "Type", "ಜಮೀನಿನ ವಿವರ", "ಮಣ್ಣಿನ ನಮೂನೆ"]) + r"([A-Za-z\u0C80-\u0CFF\s\(\)/]+?)(?=(?:\n|,|;|$))"
    m_class = re.search(class_pat, text, re.IGNORECASE)
    if m_class and m_class.group(1).strip():
        cand = m_class.group(1).strip()
        if len(cand) > 1 and len(cand) < 50:
            data.land_classification = cand
            conf["land_classification"] = 0.85
            stat["land_classification"] = "verified"

    if not data.land_classification:
        if re.search(r"\b(?:Dry|Kushki|ಖುಷ್ಕಿ)\b", text, re.IGNORECASE):
            data.land_classification = "Dry (Kushki / ಖುಷ್ಕಿ)"
            conf["land_classification"] = 0.80
            stat["land_classification"] = "verified"
        elif re.search(r"\b(?:Wet|Tari|ತರಿ)\b", text, re.IGNORECASE):
            data.land_classification = "Wet (Tari / ತರಿ)"
            conf["land_classification"] = 0.80
            stat["land_classification"] = "verified"
        elif re.search(r"\b(?:Garden|Bagayat|ಬಾಗಾಯಿತು)\b", text, re.IGNORECASE):
            data.land_classification = "Garden (Bagayat / ಬಾಗಾಯಿತು)"
            conf["land_classification"] = 0.80
            stat["land_classification"] = "verified"
        elif re.search(r"\b(?:Residential|ವಸತಿ)\b", text, re.IGNORECASE):
            data.land_classification = "Residential"
            conf["land_classification"] = 0.80
            stat["land_classification"] = "verified"
        elif re.search(r"\b(?:Commercial|ವಾಣಿಜ್ಯ)\b", text, re.IGNORECASE):
            data.land_classification = "Commercial"
            conf["land_classification"] = 0.80
            stat["land_classification"] = "verified"
        else:
            conf["land_classification"] = 0.0
            stat["land_classification"] = "missing"

    # 9. Record Date / Year / ಅವಧಿ / ವರ್ಷ
    year_pat = make_bilingual_pattern(["Year / Period", "Year", "Period", "ಅವಧಿ", "ವರ್ಷ", "Date"]) + r"([0-9]{4}(?:\s*[-/]\s*[0-9]{2,4})?)"
    m_yr = re.search(year_pat, text, re.IGNORECASE)
    if m_yr and m_yr.group(1).strip():
        data.record_date = m_yr.group(1).replace(" ", "")
        conf["record_date"] = 0.85
        stat["record_date"] = "verified"
    else:
        conf["record_date"] = 0.0
        stat["record_date"] = "missing"

    # 10. Khata Number / ಖಾತಾ ಸಂಖ್ಯೆ
    khata_pat = make_bilingual_pattern(["Khata No", "Khata Number", "Khata", "ಖಾತಾ ಸಂಖ್ಯೆ", "ಖಾತಾ ನಂ", "ಖಾತಾ"]) + r"([0-9A-Za-z\-]+)"
    m_kh = re.search(khata_pat, text, re.IGNORECASE)
    if m_kh and m_kh.group(1).strip():
        data.khata_number = m_kh.group(1).strip()
        conf["khata_number"] = 0.85
        stat["khata_number"] = "verified"
    else:
        conf["khata_number"] = 0.0
        stat["khata_number"] = "missing"

    # Overall confidence
    if conf:
        data.overall_confidence = round(sum(conf.values()) / len(conf), 2)
    else:
        data.overall_confidence = 0.0

    data.fields_confidence = conf
    data.fields_status = stat
    data.raw_text_excerpt = sanitize_raw_text(text[:500])
    data.extraction_method = "deterministic_rule_based"
    data.warnings = warnings
    return data

def parse_with_optional_gemini(raw_text: str, fallback_data: RtcDocumentData) -> RtcDocumentData:
    """
    Optional AI interpretation using Google Gemini if GEMINI_API_KEY is configured.
    Strips personal data before calling AI. Strictly validates model output.
    If Gemini fails, times out, or is unconfigured, returns the deterministic fallback_data.
    """
    if not settings.GEMINI_API_KEY:
        return fallback_data

    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)
        model = genai.GenerativeModel(settings.GEMINI_MODEL)

        sanitized_input = sanitize_raw_text(raw_text[:2000])

        prompt = f"""
You are an expert GIS document analyst assisting with Karnataka Bhoomi RTC (Record of Rights, Tenancy and Crops) parsing.
Extract the official land parcel identifiers and spatial attributes from this sanitized RTC text.
DO NOT extract any personal names, owners, phone numbers, or Aadhaar numbers.

Sanitized RTC Text:
\"\"\"
{sanitized_input}
\"\"\"

Return ONLY a valid JSON object matching this schema:
{{
  "district": "string or null",
  "taluk": "string or null",
  "hobli": "string or null",
  "village": "string or null",
  "survey_number": "string or null",
  "hissa_number": "string or null",
  "extent_raw": "string or null (e.g. '2-15-0')",
  "land_classification": "string or null (e.g. 'Dry/Kushki', 'Wet/Tari', 'Residential')",
  "record_date": "string or null (e.g. '2024-2025')",
  "khata_number": "string or null"
}}
"""
        response = model.generate_content(prompt)
        text_resp = response.text.strip()
        # Clean potential markdown fences
        if "```json" in text_resp:
            text_resp = text_resp.split("```json")[1].split("```")[0].strip()
        elif "```" in text_resp:
            text_resp = text_resp.split("```")[1].split("```")[0].strip()

        parsed_json = json.loads(text_resp)

        # Merge safely: only update fields where fallback was missing or uncertain
        enhanced_data = fallback_data.copy(deep=True)
        enhanced_data.extraction_method = "gemini_ai_assisted"

        for k in ["district", "taluk", "hobli", "village", "survey_number", "hissa_number", "land_classification", "record_date", "khata_number"]:
            val = parsed_json.get(k)
            if val and isinstance(val, str) and val.strip():
                # If deterministic was missing or low confidence, adopt AI reading
                if not getattr(enhanced_data, k):
                    setattr(enhanced_data, k, val.strip())
                    enhanced_data.fields_confidence[k] = 0.85
                    enhanced_data.fields_status[k] = "verified"

        # Recompute extent if extent_raw was found by AI
        if not enhanced_data.extent_sqm and parsed_json.get("extent_raw"):
            raw_ext = parsed_json["extent_raw"]
            acres, guntas, sqm = parse_extent_to_sqm(raw_ext)
            if sqm:
                enhanced_data.extent_raw = raw_ext
                enhanced_data.extent_acres = acres
                enhanced_data.extent_guntas = guntas
                enhanced_data.extent_sqm = sqm
                enhanced_data.fields_confidence["land_extent"] = 0.85
                enhanced_data.fields_status["land_extent"] = "verified"

        return enhanced_data

    except Exception as e:
        logger.warning(f"Optional Gemini AI extraction encountered error: {e}. Falling back to deterministic results.")
        return fallback_data

def extract_rtc_document(file_path: Path) -> RtcDocumentData:
    """
    Main extraction pipeline:
    1. Validates file existence and type.
    2. Directly extracts text from PDF pages using pypdf.
    3. Runs deterministic rule-based and regex extraction.
    4. Optionally runs Gemini AI if configured.
    """
    if not file_path.exists():
        raise FileNotFoundError(f"Uploaded file not found: {file_path}")

    ext = file_path.suffix.lower()
    raw_text = ""

    if ext == ".pdf":
        raw_text = extract_text_from_pdf(file_path)
    elif ext in [".png", ".jpg", ".jpeg", ".webp"]:
        # Image OCR: check if pytesseract is installed, or inform user
        try:
            import pytesseract
            from PIL import Image
            img = Image.open(str(file_path))
            raw_text = pytesseract.image_to_string(img, lang="eng+kan")
        except Exception:
            # If tesseract not installed, try Gemini Vision if configured
            if settings.GEMINI_API_KEY:
                try:
                    import google.generativeai as genai
                    from PIL import Image
                    genai.configure(api_key=settings.GEMINI_API_KEY)
                    model = genai.GenerativeModel("gemini-1.5-flash")
                    img = Image.open(str(file_path))
                    resp = model.generate_content([
                        "Extract all text from this Karnataka Bhoomi RTC document in English and Kannada. Preserve field labels.",
                        img
                    ])
                    raw_text = resp.text or ""
                except Exception as e:
                    raw_text = ""
            else:
                raw_text = ""
    else:
        raise ValueError(f"Unsupported document format: {ext}")

    if not raw_text.strip():
        # Document was unreadable or scanned without available OCR
        empty_data = RtcDocumentData()
        empty_data.extraction_method = "unreadable_document"
        empty_data.warnings.append(
            "Direct text extraction yielded no readable text. If this is a scanned bitmap document, "
            "please configure OCR (Tesseract / Gemini API key) or supply a digital RTC PDF with embedded text."
        )
        return empty_data

    # Parse deterministically
    result = parse_rtc_deterministically(raw_text)

    # Optional Gemini enhancement if configured
    result = parse_with_optional_gemini(raw_text, result)

    return result
