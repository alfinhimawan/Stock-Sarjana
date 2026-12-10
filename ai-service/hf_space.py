"""Hugging Face Spaces (Gradio SDK) entrypoint mounting the FastAPI ai-service."""

from __future__ import annotations

import os

# Disable Gradio Node SSR server so it never collides with Uvicorn on port 7860
os.environ["GRADIO_SSR_MODE"] = "false"

import gradio as gr
import uvicorn

try:
    import spaces
except ImportError:  # Local development outside HF ZeroGPU

    class _NoOpSpaces:
        @staticmethod
        def GPU(fn):
            return fn

    spaces = _NoOpSpaces()

from app.main import app as fastapi_app


@spaces.GPU
def _check_service_status() -> str:
    return "StokSarjana AI Service is active. Use /health, /predict, /scan-receipt, or /docs."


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
    status_btn = gr.Button("Check Service Status")
    status_out = gr.Textbox(label="Status", interactive=False)
    status_btn.click(fn=_check_service_status, outputs=status_out)

app = gr.mount_gradio_app(fastapi_app, demo, path="/", ssr_mode=False)

if __name__ == "__main__":
    host = os.environ.get("GRADIO_SERVER_NAME", "0.0.0.0")
    port = int(os.environ.get("GRADIO_SERVER_PORT") or os.environ.get("PORT") or "7860")
    print(f"Starting StokSarjana AI Service on {host}:{port} (ssr_mode=False)", flush=True)
    uvicorn.run(
        app,
        host=host,
        port=port,
    )
