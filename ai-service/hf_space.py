"""Hugging Face Spaces (Gradio SDK) entrypoint mounting the FastAPI ai-service."""

from __future__ import annotations

import os

import gradio as gr
import uvicorn

from app.main import app as fastapi_app

with gr.Blocks(title="StokSarjana AI Service") as demo:
    gr.Markdown(
        """
# StokSarjana AI Service (`ai-service`)

Layanan FastAPI untuk **Ayam Geprek Sarjana (Tim A26-CS281 — Asah 2026)**:
- `GET /health` — Cek status layanan, model forecasting, dan provider Vision.
- `POST /predict` — Prediksi pemakaian ayam harian 1–7 hari (`X-API-Key`).
- `POST /scan-receipt` — Ekstraksi draf nota pembelian via Gemini + fallback Groq (`X-API-Key`).
- `GET /docs` — Dokumentasi interaktif Swagger UI.
        """.strip()
    )

app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "7860")),
    )
