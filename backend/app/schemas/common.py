from typing import Generic, List, Optional, TypeVar
from pydantic import BaseModel, Field

T = TypeVar("T")

class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=500)
    total: int = Field(default=0, ge=0)

class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Optional[List[str]] = None
    request_id: Optional[str] = None

class ErrorResponse(BaseModel):
    error: ErrorDetail
