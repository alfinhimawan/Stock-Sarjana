"""FastAPI entrypoint for StokSarjana AI Service (W5, W6, W7)."""

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse

from app.auth import verify_api_key
from app.config import Settings, get_settings
from app.schemas import HealthResponse, PredictRequest, PredictResponse, ScanReceiptResponse
from app.services.forecaster import ChickenForecaster
from app.services.receipt_scanner import MultiProviderReceiptScanner, ReceiptError

app = FastAPI(
    title="StokSarjana AI Service",
    version="1.0.0",
    description="FastAPI service untuk forecasting pemakaian ayam (W5) dan scan nota multi-provider (W6).",
)

_forecaster_cache: ChickenForecaster | None = None


def get_forecaster(settings: Settings = Depends(get_settings)) -> ChickenForecaster:
    """Return cached ChickenForecaster instance."""
    global _forecaster_cache
    if _forecaster_cache is None:
        _forecaster_cache = ChickenForecaster(settings.model_artifact_path)
    return _forecaster_cache


@app.get("/health", response_model=HealthResponse, tags=["Health"])
def health(
    settings: Settings = Depends(get_settings),
    forecaster: ChickenForecaster = Depends(get_forecaster),
) -> HealthResponse:
    """Public health check endpoint for core-api & hosting probes."""
    scanner = MultiProviderReceiptScanner(settings)
    return HealthResponse(
        status="ok" if forecaster.is_loaded else "degraded",
        model_loaded=forecaster.is_loaded,
        model_name=forecaster.model_name if forecaster.is_loaded else None,
        model_version=forecaster.model_version if forecaster.is_loaded else None,
        vision_providers_configured=scanner.configured_providers(),
    )


@app.post(
    "/predict",
    response_model=PredictResponse,
    dependencies=[Depends(verify_api_key)],
    tags=["Forecasting"],
)
def predict(
    payload: PredictRequest,
    forecaster: ChickenForecaster = Depends(get_forecaster),
) -> PredictResponse:
    """Predict daily chicken usage for horizon_days (1..7) starting as_of_date + 1."""
    if not forecaster.is_loaded:
        raise HTTPException(
            status_code=503,
            detail={"code": "MODEL_NOT_LOADED", "message": "Model forecasting belum dimuat."},
        )
    model_name, model_version, predictions = forecaster.predict(
        as_of_date=payload.as_of_date,
        horizon_days=payload.horizon_days,
        history_30d=payload.history_30d,
    )
    return PredictResponse(
        model_name=model_name,
        model_version=model_version,
        predictions=predictions,
    )


@app.post(
    "/scan-receipt",
    response_model=ScanReceiptResponse,
    dependencies=[Depends(verify_api_key)],
    tags=["Receipt Scanner"],
)
async def scan_receipt(
    image: UploadFile = File(...),
    provider: str | None = Query(default=None, description="Opsional: groq | gemini | huggingface"),
    provider_form: str | None = Form(default=None, alias="provider"),
    settings: Settings = Depends(get_settings),
) -> ScanReceiptResponse | JSONResponse:
    """Extract chicken purchase items from a receipt image."""
    raw_bytes = await image.read()
    chosen_provider = provider or provider_form
    scanner = MultiProviderReceiptScanner(settings)
    try:
        return await scanner.scan(
            raw_bytes=raw_bytes,
            content_type=image.content_type,
            preferred_provider=chosen_provider,
        )
    except ReceiptError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": {"code": exc.code, "message": exc.message}},
        )
