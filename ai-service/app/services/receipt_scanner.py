"""Multi-provider Vision Receipt Scanner (Groq, Gemini, Hugging Face) with key rotation."""

from __future__ import annotations

import base64
from datetime import date
import io
import json
import re
from typing import Any
import httpx
from PIL import Image, UnidentifiedImageError

from app.config import Settings
from app.schemas import ReceiptItem, ScanReceiptResponse

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB per .antigravityrules

RECEIPT_SYSTEM_PROMPT = """Kamu adalah sistem ekstraksi nota pembelian bahan baku untuk UMKM Ayam Geprek Sarjana (AGS).
Tugasmu membaca gambar nota belanja dan mengembalikan JSON VALID saja (tanpa markdown code fence, tanpa penjelasan tambahan).

Aturan ekstraksi:
1. Jika gambar buram parah, terpotong tidak terbaca, atau BUKAN nota/struk belanja (misal foto selfie, pemandangan, layar kosong), kembalikan:
   {"is_valid_receipt": false, "reason": "alasan singkat", "supplier_name": null, "receipt_date": null, "items": []}
2. Jika nota terbaca:
   - supplier_name: nama toko/pemasok jika ada, else null
   - receipt_date: format YYYY-MM-DD jika terbaca, else null
   - items: daftar barang dengan field:
     * name (string): nama item; jika satuan tertulis dalam ekor atau pack, sertakan di nama misal "Ayam Karkas (ekor)" atau "Dada Lembut (pack)" agar koordinator mudah memverifikasi sebelum menyimpan
     * quantity (number > 0): jumlah satuan (ambil angkanya saja)
     * unit_price (number >= 0): harga satuan dalam Rupiah (jika tidak tertulis, hitung total_price / quantity; jika harga tidak ada sama sekali, isi 0)
     * total_price (number >= 0): total harga baris dalam Rupiah (jika tidak tertulis, hitung quantity * unit_price; jika harga tidak ada sama sekali, isi 0)
     * is_chicken (boolean): true jika item adalah ayam/potongan ayam (dada, paha, sayap, menthok, karkas, fillet, ayam potong), false untuk non-ayam (tahu, tempe, minyak, beras, cabai, plastik, dll).

Contoh Few-Shot 1 (Nota Supplier Campuran Ayam & Non-Ayam):
Output:
{
  "is_valid_receipt": true,
  "reason": null,
  "supplier_name": "Pak Saliman",
  "receipt_date": "2026-11-24",
  "items": [
    {"name": "Dada Tulang", "quantity": 60, "unit_price": 14000, "total_price": 840000, "is_chicken": true},
    {"name": "Dada Lembut (pack)", "quantity": 1, "unit_price": 0, "total_price": 0, "is_chicken": true},
    {"name": "Tahu Putih", "quantity": 80, "unit_price": 500, "total_price": 40000, "is_chicken": false}
  ]
}

Contoh Few-Shot 2 (Foto Buram / Bukan Nota):
Output:
{
  "is_valid_receipt": false,
  "reason": "Gambar terlalu buram / bukan nota pembelian",
  "supplier_name": null,
  "receipt_date": null,
  "items": []
}"""


class ReceiptError(Exception):
    """Domain error mapped to HTTP status codes in FastAPI."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def prepare_image_bytes(raw_bytes: bytes, content_type: str | None) -> tuple[bytes, str]:
    """Validate MIME/size in memory and resize oversized images to save vision tokens."""
    if not content_type or content_type.lower() not in ALLOWED_MIME_TYPES:
        raise ReceiptError(
            400,
            "UNSUPPORTED_FILE_TYPE",
            "Format file tidak didukung. Gunakan JPEG, PNG, atau WebP.",
        )
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise ReceiptError(
            400,
            "FILE_TOO_LARGE",
            "Ukuran foto nota maksimal 5 MB.",
        )
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img.verify()
        img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise ReceiptError(
            422,
            "RECEIPT_UNREADABLE",
            "Gambar rusak atau bukan foto nota yang valid. Silakan isi manual.",
        ) from exc

    max_dim = 1600
    if max(img.size) > max_dim:
        img.thumbnail((max_dim, max_dim))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85, optimize=True)
    return buf.getvalue(), "image/jpeg"


def _extract_json_object(text: str) -> dict[str, Any]:
    """Parse JSON object from model output, stripping optional markdown fences."""
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            raise ReceiptError(
                422,
                "RECEIPT_UNREADABLE",
                "Nota tidak dapat dibaca dengan jelas. Silakan isi manual.",
            )
        try:
            data = json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise ReceiptError(
                422,
                "RECEIPT_UNREADABLE",
                "Nota tidak dapat dibaca dengan jelas. Silakan isi manual.",
            ) from exc
    if not isinstance(data, dict):
        raise ReceiptError(
            422,
            "RECEIPT_UNREADABLE",
            "Format pembacaan nota tidak valid. Silakan isi manual.",
        )
    return data


def _normalize_response(payload: dict[str, Any], model_name: str) -> ScanReceiptResponse:
    """Validate extracted JSON and convert into ScanReceiptResponse."""
    if not payload.get("is_valid_receipt", False):
        raise ReceiptError(
            422,
            "RECEIPT_UNREADABLE",
            "Foto buram atau bukan nota belanja. Silakan ulangi foto atau isi manual.",
        )

    raw_items = payload.get("items") or []
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        raise ReceiptError(
            422,
            "RECEIPT_UNREADABLE",
            "Tidak ada item yang terbaca dari nota. Silakan isi manual.",
        )

    parsed_items: list[ReceiptItem] = []
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        qty = float(item.get("quantity") or 0)
        if qty <= 0:
            continue
        unit_price = max(0.0, float(item.get("unit_price") or 0))
        total_price = max(0.0, float(item.get("total_price") or (qty * unit_price)))
        if unit_price == 0 and total_price > 0:
            unit_price = round(total_price / qty, 2)
        parsed_items.append(
            ReceiptItem(
                name=name,
                quantity=qty,
                unit_price=unit_price,
                total_price=total_price,
                is_chicken=bool(item.get("is_chicken", False)),
            )
        )

    if not parsed_items:
        raise ReceiptError(
            422,
            "RECEIPT_UNREADABLE",
            "Item pada nota tidak terbaca dengan valid. Silakan isi manual.",
        )

    parsed_date: date | None = None
    raw_date = payload.get("receipt_date")
    if isinstance(raw_date, str) and raw_date.strip():
        try:
            parsed_date = date.fromisoformat(raw_date.strip()[:10])
        except ValueError:
            parsed_date = None

    supplier = payload.get("supplier_name")
    supplier_str = str(supplier).strip() if supplier else None

    return ScanReceiptResponse(
        model_name=model_name,
        supplier_name=supplier_str or None,
        receipt_date=parsed_date,
        items=parsed_items,
    )


class MultiProviderReceiptScanner:
    """Dispatches receipt OCR to Groq, Gemini, or Hugging Face with key rotation & fallback."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def configured_providers(self) -> list[str]:
        """Return list of providers that have at least one API key configured."""
        configured = []
        if self.settings.parse_keys(self.settings.groq_api_keys):
            configured.append("groq")
        if self.settings.parse_keys(self.settings.gemini_api_keys):
            configured.append("gemini")
        if self.settings.hf_api_token.strip():
            configured.append("huggingface")
        return configured

    async def _call_groq(self, image_b64: str, mime: str, api_key: str) -> str:
        url = "https://api.groq.com/openai/v1/chat/completions"
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        body = {
            "model": self.settings.groq_vision_model,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": RECEIPT_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Ekstrak nota belanja ini ke format JSON."},
                        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{image_b64}"}},
                    ],
                },
            ],
        }
        async with httpx.AsyncClient(timeout=self.settings.vision_timeout_seconds) as client:
            resp = await client.post(url, headers=headers, json=body)
        if resp.status_code == 429:
            raise ReceiptError(429, "AI_QUOTA_EXCEEDED", "Kuota Groq terlampaui.")
        if resp.status_code >= 500:
            raise ReceiptError(503, "AI_SERVICE_UNAVAILABLE", "Layanan Groq sedang bermasalah.")
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]

    async def _call_gemini(self, image_b64: str, mime: str, api_key: str) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.settings.gemini_model}:generateContent?key={api_key}"
        )
        body = {
            "contents": [
                {
                    "parts": [
                        {"text": RECEIPT_SYSTEM_PROMPT + "\n\nEkstrak nota belanja ini ke format JSON."},
                        {"inline_data": {"mime_type": mime, "data": image_b64}},
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
        async with httpx.AsyncClient(timeout=self.settings.vision_timeout_seconds) as client:
            resp = await client.post(url, json=body)
        if resp.status_code == 429:
            raise ReceiptError(429, "AI_QUOTA_EXCEEDED", "Kuota Gemini terlampaui.")
        if resp.status_code >= 500:
            raise ReceiptError(503, "AI_SERVICE_UNAVAILABLE", "Layanan Gemini sedang bermasalah.")
        resp.raise_for_status()
        return resp.json()["candidates"][0]["content"]["parts"][0]["text"]

    async def _call_huggingface(self, image_b64: str, mime: str, token: str) -> str:
        url = f"https://router.huggingface.co/v1/chat/completions"
        headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        body = {
            "model": self.settings.hf_vision_model,
            "temperature": 0.1,
            "max_tokens": 1024,
            "messages": [
                {"role": "system", "content": RECEIPT_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Ekstrak nota belanja ini ke format JSON."},
                        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{image_b64}"}},
                    ],
                },
            ],
        }
        async with httpx.AsyncClient(timeout=self.settings.vision_timeout_seconds) as client:
            resp = await client.post(url, headers=headers, json=body)
        if resp.status_code == 429:
            raise ReceiptError(429, "AI_QUOTA_EXCEEDED", "Kuota Hugging Face terlampaui.")
        if resp.status_code >= 500:
            raise ReceiptError(503, "AI_SERVICE_UNAVAILABLE", "Layanan Hugging Face bermasalah.")
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]

    def _provider_keys(self, provider: str) -> list[str]:
        if provider == "groq":
            return self.settings.parse_keys(self.settings.groq_api_keys)
        if provider == "gemini":
            return self.settings.parse_keys(self.settings.gemini_api_keys)
        if provider == "huggingface":
            tok = self.settings.hf_api_token.strip()
            return [tok] if tok else []
        return []

    async def scan(
        self,
        raw_bytes: bytes,
        content_type: str | None,
        preferred_provider: str | None = None,
    ) -> ScanReceiptResponse:
        """Scan a receipt image using preferred provider with key rotation & fallback."""
        jpeg_bytes, mime = prepare_image_bytes(raw_bytes, content_type)
        image_b64 = base64.b64encode(jpeg_bytes).decode("ascii")

        first = (preferred_provider or self.settings.default_vision_provider).strip().lower()
        order = [first] + [p for p in self.settings.fallback_providers if p != first]

        last_error: ReceiptError | None = None
        for provider in order:
            keys = self._provider_keys(provider)
            if not keys:
                continue

            for key in keys:
                try:
                    if provider == "groq":
                        raw_text = await self._call_groq(image_b64, mime, key)
                        model_label = "groq"
                    elif provider == "gemini":
                        raw_text = await self._call_gemini(image_b64, mime, key)
                        model_label = self.settings.gemini_model
                    elif provider == "huggingface":
                        raw_text = await self._call_huggingface(image_b64, mime, key)
                        model_label = self.settings.hf_vision_model
                    else:
                        continue

                    parsed = _extract_json_object(raw_text)
                    return _normalize_response(parsed, model_label)
                except ReceiptError as exc:
                    if exc.status_code == 422:
                        raise
                    last_error = exc
                    continue
                except httpx.TimeoutException:
                    last_error = ReceiptError(
                        504, "AI_SERVICE_TIMEOUT", "Permintaan ke layanan Vision timeout."
                    )
                    continue
                except httpx.HTTPError:
                    last_error = ReceiptError(
                        503, "AI_SERVICE_UNAVAILABLE", "Gagal terhubung ke layanan Vision."
                    )
                    continue

        if last_error is not None:
            raise last_error
        raise ReceiptError(
            503,
            "AI_SERVICE_UNAVAILABLE",
            "Tidak ada API key provider Vision (Groq/Gemini/HF) yang terkonfigurasi.",
        )
