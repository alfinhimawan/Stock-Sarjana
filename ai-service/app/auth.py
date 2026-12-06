"""X-API-Key authentication dependency."""

import secrets
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import APIKeyHeader

from app.config import Settings, get_settings

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def verify_api_key(
    provided_key: str | None = Security(api_key_header),
    settings: Settings = Depends(get_settings),
) -> str:
    """Validate X-API-Key header against configured AI_SERVICE_API_KEY."""
    if not provided_key or not secrets.compare_digest(
        provided_key, settings.ai_service_api_key
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_API_KEY", "message": "X-API-Key tidak valid atau kosong."},
        )
    return provided_key
