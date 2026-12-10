"""Live /batch evaluation script for StokSarjana AI Service (W5 /predict & W6 /scan-receipt)."""

from __future__ import annotations

import argparse
from datetime import date, timedelta
import io
import json
import os
from pathlib import Path
import sys
import httpx
from PIL import Image, ImageDraw, ImageFilter


def build_history_30d(as_of: date) -> list[dict]:
    items = []
    for offset in range(30, 0, -1):
        d = as_of - timedelta(days=offset)
        if d.weekday() == 6:
            items.append({"date": d.isoformat(), "pemakaian_ayam": 0, "is_missing": False})
        elif offset in (2, 3):
            items.append({"date": d.isoformat(), "pemakaian_ayam": None, "is_missing": True})
        else:
            items.append({"date": d.isoformat(), "pemakaian_ayam": 230.0, "is_missing": False})
    return items


def make_synthetic_receipt_jpeg() -> bytes:
    img = Image.new("RGB", (600, 420), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    lines = [
        "NOTA PEMBELIAN - PAK SALIMAN",
        "Tanggal: 2026-12-09",
        "----------------------------------------",
        "1. Dada Tulang   60 pcs   x 14000 = 840000",
        "2. Paha Atas     40 pcs   x 15000 = 600000",
        "3. Tahu Putih    80 pcs   x   500 =  40000",
        "----------------------------------------",
        "TOTAL: Rp 1.480.000",
    ]
    y = 30
    for ln in lines:
        draw.text((30, y), ln, fill=(10, 10, 10))
        y += 38
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def make_blurry_receipt_jpeg() -> bytes:
    img = Image.open(io.BytesIO(make_synthetic_receipt_jpeg())).filter(ImageFilter.GaussianBlur(radius=14))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=40)
    return buf.getvalue()


def make_blank_image_jpeg() -> bytes:
    img = Image.new("RGB", (400, 300), color=(240, 240, 240))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80)
    return buf.getvalue()


def run_eval(base_url: str, api_key: str, receipt_dir: Path | None) -> int:
    base_url = base_url.rstrip("/")
    headers = {"X-API-Key": api_key}
    rows: list[tuple[str, str, str]] = []

    with httpx.Client(timeout=45.0) as client:
        # 1. Health
        r_health = client.get(f"{base_url}/health")
        rows.append(("GET /health", "200 OK & model_loaded=true", f"{r_health.status_code} {r_health.text[:140]}"))

        # 2. Predict
        as_of = date(2026, 12, 9)
        r_pred = client.post(
            f"{base_url}/predict",
            headers=headers,
            json={"as_of_date": as_of.isoformat(), "horizon_days": 3, "history_30d": build_history_30d(as_of)},
        )
        rows.append(("POST /predict (3 hari)", "200 OK & predictions>=0", f"{r_pred.status_code} {r_pred.text[:140]}"))

        # 3. Scan Receipt smoke cases
        smoke_cases = [
            ("Nota sintetis jelas", ("nota_jelas.jpg", make_synthetic_receipt_jpeg(), "image/jpeg"), "200 OK"),
            ("Nota buram", ("nota_buram.jpg", make_blurry_receipt_jpeg(), "image/jpeg"), "422 RECEIPT_UNREADABLE"),
            ("Gambar kosong / bukan nota", ("blank.jpg", make_blank_image_jpeg(), "image/jpeg"), "422 RECEIPT_UNREADABLE"),
            ("File non-gambar (.txt)", ("not_image.txt", b"hello", "text/plain"), "400 UNSUPPORTED_FILE_TYPE"),
            ("File > 5 MB", ("big.jpg", b"x" * (5 * 1024 * 1024 + 100), "image/jpeg"), "400 FILE_TOO_LARGE"),
        ]
        for label, file_tuple, expected in smoke_cases:
            r = client.post(f"{base_url}/scan-receipt", headers=headers, files={"image": file_tuple})
            rows.append((label, expected, f"{r.status_code} {r.text[:140]}"))

        # 4. Optional real receipt folder
        if receipt_dir and receipt_dir.exists():
            exts = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
            for p in sorted(receipt_dir.iterdir()):
                if p.suffix.lower() in exts:
                    r = client.post(
                        f"{base_url}/scan-receipt",
                        headers=headers,
                        files={"image": (p.name, p.read_bytes(), exts[p.suffix.lower()])},
                    )
                    rows.append((f"Nota asli: {p.name}", "200 OK / 422 jika buram", f"{r.status_code} {r.text[:140]}"))

    print("\n| Kasus Uji | Ekspektasi | Hasil Aktual |")
    print("|---|---|---|")
    for k, exp, act in rows:
        act_clean = act.replace("\n", " ").replace("|", "/")
        print(f"| {k} | {exp} | `{act_clean}` |")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate live StokSarjana ai-service endpoints.")
    parser.add_argument("--base-url", default="https://alvitodev-stoksarjana-ai-service.hf.space")
    parser.add_argument("--api-key", default=os.environ.get("AI_SERVICE_API_KEY", ""))
    parser.add_argument("--dir", type=Path, default=None, help="Opsional folder berisi foto nota asli.")
    args = parser.parse_args()
    if not args.api_key:
        print("Error: set --api-key atau env AI_SERVICE_API_KEY terlebih dahulu.", file=sys.stderr)
        return 1
    return run_eval(args.base_url, args.api_key, args.dir)


if __name__ == "__main__":
    raise SystemExit(main())
