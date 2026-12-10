"""Automated tests for StokSarjana AI Service (health, predict, scan-receipt, auth)."""

from datetime import date, timedelta
import io
import json
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from PIL import Image
import pytest

from app.config import Settings, get_settings
from app.main import app


def _make_test_image_bytes() -> bytes:
    img = Image.new("RGB", (200, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _override_settings() -> Settings:
    return Settings(
        ai_service_api_key="test-secret-key",
        default_vision_provider="gemini",
        vision_fallback_order="gemini,groq,huggingface",
        gemini_api_keys="gemini-key-1,gemini-key-2",
        groq_api_keys="groq-key-1",
    )


@pytest.fixture(autouse=True)
def override_env():
    app.dependency_overrides[get_settings] = _override_settings
    yield
    app.dependency_overrides.clear()


client = TestClient(app)
AUTH_HEADERS = {"X-API-Key": "test-secret-key"}


def _build_history_30d(as_of: date) -> list[dict]:
    items = []
    for offset in range(30, 0, -1):
        d = as_of - timedelta(days=offset)
        if d.weekday() == 6:
            items.append({"date": d.isoformat(), "pemakaian_ayam": 0, "is_missing": False})
        elif offset in (2, 3, 4):
            items.append({"date": d.isoformat(), "pemakaian_ayam": None, "is_missing": True})
        else:
            items.append({"date": d.isoformat(), "pemakaian_ayam": 230.0, "is_missing": False})
    return items


def test_health_is_public():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert "gemini" in body["vision_providers_configured"]
    assert "groq" in body["vision_providers_configured"]


def test_predict_requires_api_key():
    payload = {
        "as_of_date": "2026-12-06",
        "horizon_days": 1,
        "history_30d": _build_history_30d(date(2026, 12, 6)),
    }
    resp = client.post("/predict", json=payload)
    assert resp.status_code == 401


def test_predict_handles_missing_and_sunday_zero():
    # as_of_date = 2026-12-06 (Sunday), horizon_days = 7 -> includes 2026-12-13 (Sunday)
    payload = {
        "as_of_date": "2026-12-06",
        "horizon_days": 7,
        "history_30d": _build_history_30d(date(2026, 12, 6)),
    }
    resp = client.post("/predict", json=payload, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["predictions"]) == 7
    assert body["predictions"][0]["date"] == "2026-12-07"
    for p in body["predictions"]:
        assert p["predicted_usage"] >= 0
        if date.fromisoformat(p["date"]).weekday() == 6:
            assert p["predicted_usage"] == 0.0


def test_predict_rejects_invalid_horizon():
    payload = {
        "as_of_date": "2026-12-06",
        "horizon_days": 8,
        "history_30d": _build_history_30d(date(2026, 12, 6)),
    }
    resp = client.post("/predict", json=payload, headers=AUTH_HEADERS)
    assert resp.status_code == 422


def test_scan_receipt_rejects_non_image():
    resp = client.post(
        "/scan-receipt",
        files={"image": ("note.txt", b"not-an-image", "text/plain")},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 400


def test_scan_receipt_gemini_success():
    fake_json = json.dumps(
        {
            "is_valid_receipt": True,
            "reason": None,
            "supplier_name": "CV Ayam Jaya",
            "receipt_date": "2026-12-05",
            "items": [
                {
                    "name": "Paha Atas",
                    "quantity": 60,
                    "unit_price": 15000,
                    "total_price": 900000,
                    "is_chicken": True,
                },
                {
                    "name": "Tahu Putih",
                    "quantity": 10,
                    "unit_price": 5000,
                    "total_price": 50000,
                    "is_chicken": False,
                },
            ],
        }
    )
    with patch(
        "app.services.receipt_scanner.MultiProviderReceiptScanner._call_gemini",
        new=AsyncMock(return_value=fake_json),
    ):
        resp = client.post(
            "/scan-receipt",
            files={"image": ("nota.jpg", _make_test_image_bytes(), "image/jpeg")},
            headers=AUTH_HEADERS,
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_name"] == "gemini-3.5-flash-lite"
    assert body["supplier_name"] == "CV Ayam Jaya"
    assert len(body["items"]) == 2
    assert body["items"][0]["is_chicken"] is True
    assert body["items"][1]["is_chicken"] is False


def test_scan_receipt_blurry_returns_422():
    fake_json = json.dumps(
        {
            "is_valid_receipt": False,
            "reason": "Gambar terlalu buram",
            "supplier_name": None,
            "receipt_date": None,
            "items": [],
        }
    )
    with patch(
        "app.services.receipt_scanner.MultiProviderReceiptScanner._call_gemini",
        new=AsyncMock(return_value=fake_json),
    ):
        resp = client.post(
            "/scan-receipt",
            files={"image": ("blur.jpg", _make_test_image_bytes(), "image/jpeg")},
            headers=AUTH_HEADERS,
        )
    assert resp.status_code == 422


def test_scan_receipt_fallback_from_gemini_429_to_groq():
    from app.services.receipt_scanner import ReceiptError

    groq_json = json.dumps(
        {
            "is_valid_receipt": True,
            "reason": None,
            "supplier_name": "Supplier B",
            "receipt_date": "2026-12-05",
            "items": [
                {
                    "name": "Dada Tulang",
                    "quantity": 30,
                    "unit_price": 14000,
                    "total_price": 420000,
                    "is_chicken": True,
                }
            ],
        }
    )
    with (
        patch(
            "app.services.receipt_scanner.MultiProviderReceiptScanner._call_gemini",
            new=AsyncMock(side_effect=ReceiptError(429, "AI_QUOTA_EXCEEDED", "Rate limit")),
        ),
        patch(
            "app.services.receipt_scanner.MultiProviderReceiptScanner._call_groq",
            new=AsyncMock(return_value=groq_json),
        ),
    ):
        resp = client.post(
            "/scan-receipt",
            files={"image": ("nota.jpg", _make_test_image_bytes(), "image/jpeg")},
            headers=AUTH_HEADERS,
        )
    assert resp.status_code == 200
    assert resp.json()["model_name"] == "groq"


def test_scan_receipt_expands_ayam_potong_9_into_official_cuts():
    fake_json = json.dumps(
        {
            "is_valid_receipt": True,
            "reason": None,
            "supplier_name": "PT. Saliman Riyanto Raharjo",
            "receipt_date": "2026-12-03",
            "items": [
                {
                    "name": "AYAM POTONG 9 SARJANA BEKU",
                    "quantity": 20,
                    "unit_price": 34850,
                    "total_price": 697000,
                    "is_chicken": True,
                }
            ],
        }
    )
    with patch(
        "app.services.receipt_scanner.MultiProviderReceiptScanner._call_gemini",
        new=AsyncMock(return_value=fake_json),
    ):
        resp = client.post(
            "/scan-receipt",
            files={"image": ("faktur.jpg", _make_test_image_bytes(), "image/jpeg")},
            headers=AUTH_HEADERS,
        )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert [(i["name"], i["quantity"]) for i in items] == [
        ("Dada Tulang", 40.0),
        ("Paha Atas", 40.0),
        ("Paha Bawah", 40.0),
        ("Sayap", 40.0),
        ("Menthok", 20.0),
    ]
    assert all(i["is_chicken"] is True for i in items)
    assert round(sum(i["total_price"] for i in items), 2) == 697000.0


def test_call_gemini_uses_x_goog_api_key_header_for_aq_and_aiza_keys():
    import asyncio
    from unittest.mock import MagicMock
    from app.services.receipt_scanner import MultiProviderReceiptScanner

    scanner = MultiProviderReceiptScanner(_override_settings())
    captured_calls: list[tuple[str, dict | None]] = []

    async def fake_post(url, headers=None, json=None, **kwargs):
        captured_calls.append((url, headers))
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}
        resp.raise_for_status = MagicMock()
        return resp

    with patch("httpx.AsyncClient.post", side_effect=fake_post):
        asyncio.run(scanner._call_gemini("AAAA", "image/jpeg", "AQ.testkey"))
        asyncio.run(scanner._call_gemini("AAAA", "image/jpeg", "AIzatestkey"))

    expected_url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
    assert captured_calls[0][0] == expected_url
    assert captured_calls[0][1]["x-goog-api-key"] == "AQ.testkey"
    assert captured_calls[1][0] == expected_url
    assert captured_calls[1][1]["x-goog-api-key"] == "AIzatestkey"
