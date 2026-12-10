# 🤖 StokSarjana AI Service (`ai-service`)

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.5+-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

> **Layanan AI & Machine Learning:** _Forecasting Pemakaian Ayam (W5) & Scan Nota Multi-Provider (W6–W7)_  
> Proyek Capstone Tim **A26-CS281** — Program **Asah led by Dicoding Supported by GoTo**

---

## 📑 Daftar Isi

- [Tentang Layanan](#-tentang-layanan)
- [Permasalahan yang Diselesaikan Model](#-permasalahan-yang-diselesaikan-model)
- [Sumber Data, Dataset, Library, dan API](#-sumber-data-dataset-library-dan-api)
- [Tahapan Preprocessing & Feature Engineering](#-tahapan-preprocessing--feature-engineering)
- [Perbandingan Model Forecasting (W5) & Hyperparameter Tuning](#-perbandingan-model-forecasting-w5--hyperparameter-tuning)
- [Fitur Generative AI Scan Nota (W6)](#-fitur-generative-ai-scan-nota-w6)
- [Daftar Endpoint FastAPI](#-daftar-endpoint-fastapi)
- [Struktur Direktori](#-struktur-direktori)
- [Panduan Instalasi & Menjalankan Layanan](#-panduan-instalasi--menjalankan-layanan)
- [Pengujian Otomatis](#-pengujian-otomatis)
- [Kontrak Integrasi](#-kontrak-integrasi)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Layanan

**StokSarjana AI Service** adalah layanan mikro berbasis **Python & FastAPI** yang diakses oleh `core-api` melalui autentikasi header `X-API-Key`. Layanan ini menjalankan dua kapabilitas inti kecerdasan buatan untuk **Ayam Geprek Sarjana (AGS — Kopma UNY)**:

1. **Forecasting pemakaian ayam harian (`POST /predict`)** untuk horizon 1–7 hari ke depan memakai 21 fitur aman bebas *data leakage* dari dataset bersih Data Science (`pemakaian_ayam_harian.csv`).
2. **Ekstraksi draf nota pembelian (`POST /scan-receipt`)** dari foto nota supplier memakai arsitektur Vision multi-provider (**Gemini** sebagai utama, dengan fallback otomatis ke **Groq** dan **Hugging Face**) lengkap dengan rotasi API key cadangan.

---

## 🎯 Permasalahan yang Diselesaikan Model

Berdasarkan wawancara dan dokumen operasional UMKM (`Reformasi AGS.pdf` & laporan stok bulanan), koordinator dapur Ayam Geprek Sarjana selama ini menghadapi dua masalah utama pada pengendalian stok ayam:

1. **Keputusan order masih memakai aturan statis** (`>45` ekor tidak order s.d. `<25` ekor order 40 ekor) tanpa memperhitungkan hari dalam sepekan, masa kuliah aktif, PKKMB, libur semester, Ramadhan, maupun pergeseran permintaan pasca penutupan gerbang kampus Juni 2026. Akibatnya stok malam sering menumpuk (~338 potong vs *safety stock* 100 potong).
   - **Solusi W5:** Model *machine learning time-series forecasting* memprediksi pemakaian ayam harian 1–7 hari ke depan sebagai input rumus rekomendasi jumlah beli di `core-api`.
2. **Pencatatan nota pembelian masih manual** (difoto ke WhatsApp lalu diketik ulang ke spreadsheet), rawan salah input dan memakan waktu.
   - **Solusi W6:** Fitur *scan* nota berbasis Generative AI Multimodal mengekstrak nama barang, jumlah, harga, serta memisahkan item ayam dan non-ayam (*Tahu*, minyak, dll.) menjadi draf JSON terstruktur yang diverifikasi koordinator sebelum disimpan.

---

## 📊 Sumber Data, Dataset, Library, dan API

| Komponen | Sumber / Versi | Fungsi & Keterangan |
|---|---|---|
| **Dataset Utama** | [`../data-science/data/processed/pemakaian_ayam_harian.csv`](../data-science/data/processed/pemakaian_ayam_harian.csv) (1.065 baris: 2 Jan 2024 – 1 Des 2026) | Dihasilkan tim Data Science dari *Summary Sales* D'Retail (861 hari buka, 163.569 transaksi) & 6 PDF stok fisik Nov 2026. **Keterbatasan:** data di luar Nov 2026 berlabel `estimasi_terkalibrasi_dretail` (faktor kalibrasi Rp15.532,20/potong; `r = 0,9953`). |
| **API Generative AI (Utama)** | **Google Gemini API** (`gemini-2.5-flash` via Google AI Studio REST) | Ekstraksi OCR + JSON terstruktur dari foto nota belanja (*free tier*). |
| **API Generative AI (Fallback)** | **Groq Vision API** (`meta-llama/llama-4-scout-17b-16e-instruct`) & **Hugging Face Router** (`Qwen/Qwen2.5-VL-7B-Instruct`) | Fallback otomatis saat provider utama terkena limit kuota (`429`) atau *timeout*. |
| **Library Produksi** | `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings`, `python-multipart`, `httpx`, `pillow`, `numpy`, `pandas`, `scikit-learn`, `joblib`, `pytest` | Disimpan di [`requirements.txt`](./requirements.txt). |
| **Library Eksperimen (Dev)** | `tensorflow` (`2.22.0` / Keras), `matplotlib`, `nbformat`, `nbconvert`, `ipykernel` | Disimpan di [`training/requirements-train.txt`](./training/requirements-train.txt) untuk eksperimen LSTM & notebook (tidak dimasukkan ke Docker produksi agar image tetap ringan). |

---

## ⚙️ Tahapan Preprocessing & Feature Engineering

1. **Pembagian Data Kronologis (`split_set`):**
   - `train + val`: `2024-01-02` s.d. `2026-09-30` (1.003 baris)
   - `test`: `2026-10-01` s.d. `2026-12-01` (62 baris)
   - `test_aktual_nov2026`: subset `2026-11-01` s.d. `2026-11-30` (30 baris: 25 hari buka dengan stok fisik aktual + 5 hari Minggu tutup)
2. **21 Fitur Aman Bebas Data Leakage (`app/services/calendar_features.py`):**
   - **Kalender & Siklikal (6 fitur):** `hari_ke`, `bulan`, `dow_sin`, `dow_cos`, `month_sin`, `month_cos`.
   - **Lag & Rolling Historis (10 fitur, dihitung ketat dari `< target_date`):** `lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28`, `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_30`.
   - **Kalender Akademik UNY & Rezim (5 fitur):** `is_akhir_pekan`, `is_ramadhan_lebaran`, `is_pkkmb_awal_gasal`, `is_libur_semester`, `is_setelah_penutupan_gerbang`.
3. **Imputasi & Aturan Bisnis Saat Inference (`app/services/forecaster.py`):**
   - Hari buka dengan data kosong (`is_missing: true`, misal celah 2–5 Des) diimputasi dengan rata-rata hari yang sama (*same-weekday mean*) dari `history_30d`.
   - *Post-processing* menjamin prediksi tidak pernah negatif (`max(0.0, pred)`) dan setiap hari **Minggu (`hari_ke == 6`) selalu `0.0`** karena outlet tutup.
   - Prediksi multi-hari (1–7 hari) dijalankan secara rekursif agar lag dan rolling tetap konsisten.

---

## 📈 Perbandingan Model Forecasting (W5) & Hyperparameter Tuning

Seluruh kandidat model dilatih pada `train + val` (1.003 baris) dan dievaluasi pada data uji yang sama (`test` 62 hari & `test_aktual_nov2026` 30 hari) menggunakan metrik **MAE** dan **RMSE**. Notebook eksperimen lengkap beserta grafik tersedia di [`training/W5_Forecasting_Comparison_RF_vs_LSTM.ipynb`](./training/W5_Forecasting_Comparison_RF_vs_LSTM.ipynb) dan hasil JSON di [`training/evaluation_results.json`](./training/evaluation_results.json).

| Model | MAE Test (62 Hari) | RMSE Test (62 Hari) | MAE Nov 2026 (30 Hari) | RMSE Nov 2026 (30 Hari) | Keterangan |
|---|---:|---:|---:|---:|---|
| **`hist_gradient_boosting_tuned`** | **24.956** | **39.157** | 17.751 | 27.420 | **TERPILIH (Produksi v1.1.0)** — `TimeSeriesSplit(5)` |
| `random_forest_default` | 26.683 | 42.400 | **16.676** | **23.200** | Mengalahkan baseline & LSTM |
| `hist_gradient_boosting_default` | 27.626 | 44.880 | 20.126 | 29.800 | Sebelum tuning |
| `random_forest_tuned` | 27.956 | 43.061 | 19.416 | 27.243 | `TimeSeriesSplit(5)` |
| `baseline_dow_recent28` | 29.315 | 44.653 | 20.925 | 28.838 | Baseline terkuat Data Science |
| `mlp_neural_net` | 31.067 | 44.899 | 24.857 | 33.386 | `MLPRegressor(64, 32)` |
| `fallback_7_hari_buka` | 49.915 | 82.098 | 36.710 | 52.351 | Fallback rata-rata 7 hari buka |
| `lstm_deep_learning` | 93.113 | 127.882 | 131.849 | 164.182 | Keras `LSTM(64)` (`lookback=14`, `StandardScaler` pada `X`) |

### Analisis & Alasan Pemilihan Model Terbaik

1. **Dampak Hyperparameter Tuning:** Penyetelan hyperparameter berbasis `TimeSeriesSplit(n_splits=5)` pada `HistGradientBoostingRegressor` (`max_iter=150, max_depth=3, learning_rate=0.05, min_samples_leaf=15`) menurunkan **MAE Test dari 27.626 menjadi 24.956** (-9,7%) dan **RMSE dari 44.880 menjadi 39.157**, sekaligus mengungguli `baseline_dow_recent28` (**29.315**).
2. **Perbandingan Tree Ensemble vs LSTM:** Pada dataset tabular harian ~1.003 baris yang memiliki pergeseran rezim permintaan (penutupan gerbang kampus Juni 2026), *tree-based ensemble* (`HistGradientBoostingRegressor` dan `RandomForestRegressor`) menangkap interaksi fitur kalender akademik + lag jauh lebih stabil dibanding `LSTM` (*sequential deep learning* membutuhkan volume data ribuan hingga puluhan ribu baris agar generalisasinya optimal). Selain itu, model `scikit-learn` jauh lebih ringan dan cepat dijalankan di container Docker free tier tanpa dependensi TensorFlow.
3. **Verifikasi Aturan Bisnis:** Nilai minimum prediksi seluruh model pada data uji adalah `0.0` dan seluruh prediksi hari Minggu adalah `0.0`.

---

## 🧾 Fitur Generative AI Scan Nota (W6)

- **Alur Provider:** `gemini` (`gemini-2.5-flash` sebagai utama sesuai Project Plan) → fallback otomatis ke `groq` → `huggingface` jika terjadi HTTP `429` (batas kuota free tier) atau *timeout*, dengan dukungan rotasi beberapa API key yang dipisah koma pada `.env`.
- **Prompt Terstruktur & Few-Shot (`app/services/receipt_scanner.py`):**
  - Memaksa output **JSON murni** dengan `responseMimeType: application/json` (Gemini) / `response_format: json_object` (Groq).
  - Dilengkapi **2 contoh *few-shot*** (nota supplier ayam campuran item non-ayam seperti *Tahu*, dan foto buram/bukan nota) serta pelabelan konteks satuan (`(ekor)`/`(pack)`) agar koordinator mudah memverifikasi draf sebelum disimpan ke `core-api`.
- **Validasi & Penanganan Error:**
  - File non-gambar atau > 5 MB ditolak dengan `400 UNSUPPORTED_FILE_TYPE` / `400 FILE_TOO_LARGE`.
  - Foto buram / bukan nota / tidak ada item terbaca ditolak dengan `422 RECEIPT_UNREADABLE` agar koordinator diarahkan mengisi manual.
  - Kegagalan kuota/timeout mengembalikan kode terstandar (`429 AI_QUOTA_EXCEEDED`, `504 AI_SERVICE_TIMEOUT`, `503 AI_SERVICE_UNAVAILABLE`).

---

## 🌐 Daftar Endpoint FastAPI

Dokumentasi Swagger interaktif otomatis tersedia di `http://localhost:8000/docs` saat dijalankan lokal dan spesifikasi statis di [`openapi.json`](./openapi.json).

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
│       ├── calendar_features.py      # Ekstraksi 21 fitur kalender, siklikal & akademik UNY
│       ├── forecaster.py             # Layanan inferensi ChickenForecaster
│       └── receipt_scanner.py        # MultiProviderReceiptScanner (Gemini/Groq/HF + few-shot + fallback)
├── artifacts/
│   └── forecast_model.joblib         # Artefak model forecasting terlatih (v1.1.0)
├── docs/
│   └── Draft_Isian_NextGen_AI_Project_Brief_Alvito.md
├── training/
│   ├── train_forecast.py             # Skrip pelatihan, tuning TimeSeriesSplit & evaluasi RF vs LSTM (W5)
│   ├── W5_Forecasting_Comparison_RF_vs_LSTM.ipynb
│   ├── evaluation_results.json
│   └── requirements-train.txt
├── tests/
│   └── test_api.py                   # Automated test endpoint & skema (Pytest: 8/8 lulus)
├── .env.example
├── .gitignore
├── CONTRACT.md                       # Catatan kontrak komunikasi dengan core-api
├── Dockerfile                        # Image Python 3.11-slim (port 7860)
├── openapi.json                      # Spesifikasi OpenAPI live FastAPI
├── requirements.txt
└── README.md
```

---

## 🛠️ Panduan Instalasi & Menjalankan Layanan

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
| `DEFAULT_VISION_PROVIDER` | Provider utama scan nota: `gemini`, `groq`, atau `huggingface` (default `gemini`) |
| `VISION_FALLBACK_ORDER` | Urutan fallback otomatis dipisah koma (default `gemini,groq,huggingface`) |
| `GEMINI_API_KEYS`, `GEMINI_MODEL` | Key Google Gemini AI Studio (dipisah koma untuk rotasi 429) & model (default `gemini-2.5-flash`) |
| `GROQ_API_KEYS`, `GROQ_VISION_MODEL` | Key Groq (fallback otomatis) & nama model Vision |
| `HF_API_TOKEN`, `HF_VISION_MODEL` | Token Hugging Face Inference API (opsional fallback ke-3) & model Vision |
| `MODEL_ARTIFACT_PATH` | Path artefak model terlatih (default `artifacts/forecast_model.joblib`) |
| `VISION_TIMEOUT_SECONDS` | Batas waktu permintaan ke provider Vision dalam detik (default `18`) |

> [!WARNING]
> Jangan pernah meng-commit file `.env` maupun API key provider Vision ke repositori GitHub.

### Training Model Forecasting (W5)

```bash
pip install -r training/requirements-train.txt
python training/train_forecast.py
```

### Menjalankan Server FastAPI (W7)

```bash
uvicorn app.main:app --reload --port 8000
```

Buka `http://localhost:8000/docs` untuk mencoba endpoint melalui Swagger UI.

### Deploy ke Hugging Face Spaces (Docker, Gratis Tanpa Kartu Kredit)

1. Buat Space baru di Hugging Face dengan SDK **Docker (Blank)**.
2. Push isi folder `ai-service/` (`Dockerfile` sudah mengarah ke port `7860`).
3. Tambahkan **Secrets** di Settings Space: `AI_SERVICE_API_KEY`, `GEMINI_API_KEYS`, `GROQ_API_KEYS`, `DEFAULT_VISION_PROVIDER=gemini`, `VISION_FALLBACK_ORDER=gemini,groq,huggingface`.
4. Verifikasi melalui `https://<space-anda>.hf.space/health` dan `https://<space-anda>.hf.space/docs`.

---

## 🧪 Pengujian Otomatis

```bash
python -m pytest -v
```

---

## 📜 Kontrak Integrasi

- Catatan kontrak ringkas: [`CONTRACT.md`](./CONTRACT.md)
- Spesifikasi OpenAPI live FastAPI: [`openapi.json`](./openapi.json)
- Spesifikasi OpenAPI 3.0.3 lengkap lintas layanan: [`../ai-fullstack/core-api/contracts/ai-service.openapi.yaml`](../ai-fullstack/core-api/contracts/ai-service.openapi.yaml)

---

## 👨‍💻 Tim Developer

| # | Nama | ID | Learning Path | Role |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Muhammad Alvito Devanova** | `ae015b6y1089` | Next-Gen AI Engineer | Leader |
| 2 | **Glenferdinza Aghis Asyadda Rayndika Efian** | `ae015b6y0679` | Next-Gen AI Engineer | Member |
