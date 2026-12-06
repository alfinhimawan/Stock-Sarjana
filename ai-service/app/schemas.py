"""Pydantic request and response schemas matching core-api contract."""

from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class HistoryItem(BaseModel):
    """Single historical daily chicken usage record."""

    date: date
    pemakaian_ayam: float | None = Field(default=None, ge=0)
    is_missing: bool = False


class PredictRequest(BaseModel):
    """Request payload for POST /predict."""

    as_of_date: date
    horizon_days: int = Field(default=1, ge=1, le=7)
    history_30d: list[HistoryItem] = Field(..., min_length=1)

    @field_validator("history_30d")
    @classmethod
    def ensure_unique_dates(cls, v: list[HistoryItem]) -> list[HistoryItem]:
        """Reject duplicate dates in history_30d."""
        dates = [item.date for item in v]
        if len(dates) != len(set(dates)):
            raise ValueError("history_30d contains duplicate dates")
        return v


class PredictionPoint(BaseModel):
    """Single forecasted day output."""

    date: date
    predicted_usage: float = Field(..., ge=0)


class PredictResponse(BaseModel):
    """Response payload for POST /predict."""

    model_name: str
    model_version: str
    predictions: list[PredictionPoint]


class ReceiptItem(BaseModel):
    """Single extracted line item from a purchase receipt."""

    name: str
    quantity: float = Field(..., gt=0)
    unit_price: float = Field(..., ge=0)
    total_price: float = Field(..., ge=0)
    is_chicken: bool


class ScanReceiptResponse(BaseModel):
    """Response payload for POST /scan-receipt."""

    model_name: str
    supplier_name: str | None = None
    receipt_date: date | None = None
    items: list[ReceiptItem]


class HealthResponse(BaseModel):
    """Response payload for GET /health."""

    status: Literal["ok", "degraded"]
    model_loaded: bool
    model_name: str | None = None
    model_version: str | None = None
    vision_providers_configured: list[str]
