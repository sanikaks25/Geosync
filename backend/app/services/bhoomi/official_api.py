import logging
from typing import Any, Dict, Optional, Tuple
from app.core.config import settings

logger = logging.getLogger(__name__)

class BhoomiOfficialApiService:
    """
    Interface for official Government of Karnataka Bhoomi Enterprise Integration.
    Adheres strictly to Section 6 of requirements:
    - Never bypasses security controls or scrapes protected portals.
    - If official authorized API credentials are provided via KSWAN / Revenue Department MoU,
      queries the authorized endpoint.
    - If credentials are not configured, transparently reports that live government API access
      is not authorized for this installation, without fabricating results.
    """

    @classmethod
    def is_configured(cls) -> bool:
        return bool(settings.BHOOMI_API_ENDPOINT and settings.BHOOMI_API_KEY)

    @classmethod
    def get_service_status(cls) -> Dict[str, Any]:
        configured = cls.is_configured()
        if configured:
            return {
                "available": True,
                "status_code": "CONFIGURED",
                "message": "Official Karnataka Bhoomi Enterprise Gateway is configured.",
                "endpoint": settings.BHOOMI_API_ENDPOINT,
            }
        else:
            return {
                "available": False,
                "status_code": "NOT_CONFIGURED",
                "message": (
                    "Official Karnataka Bhoomi Enterprise API integration requires an authorized "
                    "Government of Karnataka (Revenue Department) KSWAN enterprise token and MoU credentials. "
                    "Because live government credentials are not configured, the platform is operating in authentic "
                    "Document-Based Validation mode using genuine user-supplied RTC documents."
                ),
                "endpoint": None,
            }

    @classmethod
    async def fetch_live_record(
        cls,
        district: str,
        taluk: str,
        hobli: str,
        village: str,
        survey_number: str,
        hissa_number: Optional[str] = None
    ) -> Tuple[bool, Optional[Dict[str, Any]], str]:
        """
        Attempts to query official Bhoomi API if configured.
        Returns: (success, record_data, message)
        """
        if not cls.is_configured():
            return False, None, (
                "Official Bhoomi API is not authorized or configured on this server. "
                "No live government API query was conducted. Please use Document-Based Validation."
            )

        try:
            import httpx
            headers = {
                "Authorization": f"Bearer {settings.BHOOMI_API_KEY}",
                "X-Client-ID": settings.BHOOMI_CLIENT_ID or "GeoSync-Enterprise",
                "Accept": "application/json",
            }
            params = {
                "district": district,
                "taluk": taluk,
                "hobli": hobli,
                "village": village,
                "survey_no": survey_number,
                "hissa_no": hissa_number or "*",
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(f"{settings.BHOOMI_API_ENDPOINT}/rtc/fetch", params=params, headers=headers)
                if resp.status_code == 200:
                    return True, resp.json(), "Official Bhoomi record retrieved successfully."
                else:
                    return False, None, f"Official Bhoomi API returned HTTP {resp.status_code}: {resp.text}"
        except Exception as e:
            logger.error(f"Error querying official Bhoomi API: {e}")
            return False, None, f"Failed to connect to official Bhoomi gateway: {str(e)}"
