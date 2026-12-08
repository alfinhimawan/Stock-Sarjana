# 🤖 StokSarjana AI Service (`ai-service`)

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.5+-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

> **Layanan AI & Machine Learning:** _Forecasting Pemakaian Ayam (W5) & Scan Nota Multi-Provider (W6–W7)_  
> Proyek Capstone Tim **A26-CS281** — Program **Asah led by Dicoding**

---

## 📑 Daftar Isi

- [Tentang Layanan](#-tentang-layanan)
- [Fitur Utama](#-fitur-utama)
- [Daftar Endpoint FastAPI](#-daftar-endpoint-fastapi)
- [Struktur Direktori](#-struktur-direktori)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Panduan Instalasi & Menjalankan Layanan](#-panduan-instalasi--menjalankan-layanan)
  - [Prasyarat](#prasyarat)
  - [Setup Virtual Environment & Dependensi](#setup-virtual-environment--dependensi)
  - [Konfigurasi Environment](#konfigurasi-environment)
  - [Training Model Forecasting (W5)](#training-model-forecasting-w5)
  - [Menjalankan Server FastAPI (W7)](#menjalankan-server-fastapi-w7)
  - [Menjalankan via Docker (Hugging Face Spaces)](#menjalankan-via-docker-hugging-face-spaces)
- [Pengujian Otomatis](#-pengujian-otomatis)
- [Kontrak Integrasi](#-kontrak-integrasi)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Layanan

**StokSarjana AI Service** adalah layanan mikro berbasis **Python & FastAPI** yang diakses oleh `core-api` melalui autentikasi header `X-API-Key`. Layanan ini menjalankan dua kapabilitas inti kecerdasan buatan untuk **Ayam Geprek Sarjana (AGS)**:

1. **Forecasting pemakaian ayam harian (`POST /predict`)** untuk horizon 1–7 hari ke depan memakai 21 fitur aman bebas *data leakage* dari dataset bersih Data Science (`pemakaian_ayam_harian.csv`).
2. **Ekstraksi draf nota pembelian (`POST /scan-receipt`)** dari foto nota supplier memakai arsitektur Vision multi-provider (**Groq**, **Gemini**, dan **Hugging Face**) lengkap dengan rotasi API key cadangan dan *auto-fallback*.

---

## ✨ Fitur Utama

- **Forecasting Bebas *Data Leakage* (W5):** model dilatih menggunakan 21 fitur aman (kalender, fitur siklikal `sin`/`cos`, *lag*, dan *rolling window*) serta menangani hari tutup/Minggu dan `is_missing` secara aman.
- **Scan Nota Multi-Provider (W6):** mendukung pemilihan provider (`groq`, `gemini`, `huggingface`), rotasi banyak API key (dipisah koma) saat menghadapi *rate limit* (`429`), dan urutan *fallback* otomatis (`VISION_FALLBACK_ORDER`).
- **Autentikasi Server-to-Server:** seluruh endpoint inferensi dilindungi header `X-API-Key` (`AI_SERVICE_API_KEY`); hanya `GET /health` yang bersifat publik untuk probe hosting.
- **Siap Deploy Kontainer (W7):** dilengkapi `Dockerfile` berbasis `python:3.11-slim` pada port `7860` yang kompatibel langsung dengan **Hugging Face Spaces**.

---

## 🌐 Daftar Endpoint FastAPI

Dokumentasi Swagger interaktif otomatis tersedia di `http://localhost:8000/docs` saat dijalankan lokal.

| Method | Endpoint | Auth | Deskripsi |
| :----- | :------- | :--- | :-------- |
| `GET` | `/health` | Publik | Cek status layanan, status muat model (`model_loaded`, `model_name`, `model_version`), dan daftar provider Vision yang terkonfigurasi |
| `POST` | `/predict` | `X-API-Key` | Prediksi pemakaian ayam harian untuk `horizon_days` (1–7 hari mulai `as_of_date + 1`) berdasarkan `history_30d` |
| `POST` | `/scan-receipt` | `X-API-Key` | Ekstraksi draf item pembelian dari unggahan foto nota (`multipart/form-data`, field `image`, opsional `provider`) |

---

## 📂 Struktur Direktori

```text
ai-service/
├── app/
│   ├── __init__.py
│   ├── auth.py                       # Verifikasi header X-API-Key
│   ├── config.py                     # Pembacaan konfigurasi via pydantic-settings
│   ├── main.py                       # Entrypoint FastAPI (/health, /predict, /scan-receipt)
│   ├── schemas.py                    # Skema request & response Pydantic
│   └── services/
│       ├── __init__.py
│       ├── calendar_features.py      # Ekstraksi fitur kalender & siklikal
│       ├── forecaster.py             # Layanan inferensi ChickenForecaster
│       └── receipt_scanner.py        # MultiProviderReceiptScanner (Groq/Gemini/HF + fallback)
├── artifacts/
│   └── forecast_model.joblib         # Artefak model forecasting terlatih
├── training/
│   └── train_forecast.py             # Skrip pelatihan model forecasting (W5)
├── tests/
│   └── test_api.py                   # Automated test endpoint & skema (Pytest)
├── .env.example
├── .gitignore
├── CONTRACT.md                       # Catatan kontrak komunikasi dengan core-api
├── Dockerfile                        # Image Python 3.11-slim (port 7860)
├── requirements.txt
└── README.md
```

---

## 💻 Teknologi yang Digunakan

- **Runtime & Kontainer:** Python 3.11, Docker (`python:3.11-slim`)
- **Web Framework & Validasi:** FastAPI (`fastapi`), Uvicorn (`uvicorn[standard]`), Pydantic (`pydantic`), Pydantic Settings (`pydantic-settings`), `python-multipart`
- **HTTP Client & Pemrosesan Gambar:** HTTPX (`httpx`) untuk pemanggilan REST Vision API (Groq, Gemini, Hugging Face), Pillow (`pillow`)
- **Machine Learning & Data:** NumPy (`numpy`), Pandas (`pandas`), Scikit-learn (`scikit-learn`), Joblib (`joblib`)
- **Pengujian:** Pytest (`pytest`)

---

## 🛠️ Panduan Instalasi & Menjalankan Layanan

### Prasyarat

- **Python 3.11** dan `pip`
- *(Opsional)* **Docker** untuk membangun dan menjalankan image produksi

### Setup Virtual Environment & Dependensi

```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

### Konfigurasi Environment

| Variabel | Keterangan |
| :------- | :--------- |
| `AI_SERVICE_API_KEY` | Kunci autentikasi `X-API-Key` yang dibagikan dengan `core-api` (wajib untuk produksi) |
| `DEFAULT_VISION_PROVIDER` | Provider utama scan nota: `groq`, `gemini`, atau `huggingface` (default `groq`) |
| `VISION_FALLBACK_ORDER` | Urutan fallback otomatis dipisah koma (default `groq,gemini,huggingface`) |
| `GROQ_API_KEYS`, `GROQ_VISION_MODEL` | Satu atau beberapa key Groq (dipisah koma untuk rotasi 429) & nama model Vision |
| `GEMINI_API_KEYS`, `GEMINI_MODEL` | Key Google Gemini (opsional/fallback) & model (default `gemini-2.5-flash`) |
| `HF_API_TOKEN`, `HF_VISION_MODEL` | Token Hugging Face Inference API (opsional/fallback) & model Vision |
| `MODEL_ARTIFACT_PATH` | Path artefak model terlatih (default `artifacts/forecast_model.joblib`) |
| `VISION_TIMEOUT_SECONDS` | Batas waktu permintaan ke provider Vision dalam detik (default `18`) |

> [!WARNING]
> Jangan pernah meng-commit file `.env` maupun API key provider Vision ke repositori GitHub.

### Training Model Forecasting (W5)

```bash
python training/train_forecast.py
```

Perintah di atas melatih model menggunakan dataset Data Science dan menyimpan artefak terbaik ke `artifacts/forecast_model.joblib`.

### Menjalankan Server FastAPI (W7)

```bash
uvicorn app.main:app --reload --port 8000
```

Buka `http://localhost:8000/docs` untuk mencoba endpoint melalui Swagger UI.

### Menjalankan via Docker (Hugging Face Spaces)

```bash
docker build -t stoksarjana-ai-service .
docker run -p 7860:7860 --env-file .env stoksarjana-ai-service
```

---

## 🧪 Pengujian Otomatis

```bash
pytest -v
```

---

## 📜 Kontrak Integrasi

- Catatan kontrak ringkas: [`CONTRACT.md`](./CONTRACT.md)
- Spesifikasi OpenAPI 3.0.3 lengkap lintas layanan: [`../ai-fullstack/core-api/contracts/ai-service.openapi.yaml`](../ai-fullstack/core-api/contracts/ai-service.openapi.yaml)

---

## 👨‍💻 Tim Developer

| # | Nama | ID | Learning Path | Role |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Alfin Himawan Santosa** | `fs015b6y0140` | AI Full-Stack Developer | Member |
| 2 | **Naufal Akramziyad Putra Heryadi** | `fs015b6y1342` | AI Full-Stack Developer | Member |
| 3 | **Afzaal Mawla Syamsher Ulhaq** | `ds015b6y0067` | Data Science Specialist | Member |
| 4 | **Muhamad Anggara Ramadhan** | `ds318b6y1913` | Data Science Specialist | Member |
| 5 | **Muhammad Alvito Devanova** | `ae015b6y1089` | Next-Gen AI Engineer | Leader |
| 6 | **Glenferdinza Aghis Asyadda Rayndika Efian** | `ae015b6y0679` | Next-Gen AI Engineer | Member |
