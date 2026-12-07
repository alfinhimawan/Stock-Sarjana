# Draf Isian Bagian Next-Gen AI — `[Asah 2026] Project Brief - A26-CS281`

Dokumen ini memuat materi siap salin porsi **Next-Gen AI Engineer** (`Muhammad Alvito Devanova - AE015B6Y1089` dan `Glenferdinza Aghis Asyadda R.E - AE015B6Y0679`) untuk berkas `[Asah 2026] Project Brief - A26-CS281.docx`. Seluruh angka evaluasi merujuk langsung pada hasil pengujian aktual di `ai-service/training/evaluation_results.json` dan `ai-service/tests/test_api.py`.

---

## 1. Kalimat Kontribusi Next-Gen AI untuk Bagian 2 (Ringkasan Hasil Proyek)
*(Siap digabungkan dengan bagian Data Science dan AI Full-Stack agar total <= 250 kata)*:

> Tim Next-Gen AI membangun layanan `ai-service` berbasis FastAPI yang menyediakan model *forecasting* pemakaian ayam harian (`POST /predict`) serta fitur *scan* nota pembelian otomatis berbasis Gemini API dengan *fallback* otomatis ke Groq (`POST /scan-receipt`). Pada tahap pemodelan, tim membandingkan *baseline* Data Science, Random Forest, HistGradientBoosting, MLP, dan LSTM menggunakan 21 fitur aman tanpa *data leakage* serta penyetelan hyperparameter `TimeSeriesSplit`. Model terpilih `hist_gradient_boosting_tuned` mencapai MAE `24,956` potong pada data uji (62 hari) dan `17,751` potong pada stok fisik aktual November 2026, mengungguli *baseline* terkuat (`29,315`) dan LSTM (`93,113`), dengan jaminan prediksi non-negatif dan hari Minggu bernilai `0`. Fitur *scan* nota menggunakan *few-shot prompt* JSON terstruktur yang mengekstrak draf item ayam dan mengabaikan item non-ayam untuk diverifikasi koordinator sebelum disimpan.

---

## 2. Baris Tabel Bagian 3 (Status Akhir dan Perubahan Proyek — Porsi Next-Gen AI)

| Fitur / hasil kerja | Target awal / indikator selesai | Status dan bukti | Perubahan / kendala |
| :--- | :--- | :--- | :--- |
| **W5 Model forecasting pemakaian ayam** | Permasalahan, preprocessing, sumber data, dan library tertulis di README; membandingkan Random Forest dan LSTM memakai MAE & RMSE; model terpilih lebih baik dari baseline. | **Selesai.** Evaluasi pada `test` (62 hari) dan `test_aktual_nov2026` (30 hari) menunjukkan `hist_gradient_boosting_tuned` mencapai MAE `24,956` (RMSE `39,157`), disusul `random_forest_default` MAE `26,683`, mengungguli `baseline_dow_recent28` (`29,315`) dan `lstm_deep_learning` (`93,113`), dengan `min_pred = 0,0` dan prediksi Minggu `0,0`. Bukti: `ai-service/training/train_forecast.py`, `ai-service/training/W5_Forecasting_Comparison_RF_vs_LSTM.ipynb`, `ai-service/README.md`. | Kami menambahkan kandidat `HistGradientBoostingRegressor` + tuning `TimeSeriesSplit(5)` serta `MLPRegressor` di luar daftar awal RF vs LSTM. Pada dataset tabular ~1.003 baris, *tree ensemble* jauh lebih akurat dan ringan di Docker dibanding LSTM, sehingga `hist_gradient_boosting_tuned` dipilih sebagai artefak produksi. |
| **W6 Fitur Gen AI scan nota pembelian (Gemini API)** | Prompt *few-shot* menghasilkan JSON konsisten; minimal 80% dari 20 nota uji terbaca benar, item non-ayam diabaikan, data baru tersimpan setelah dikonfirmasi koordinator. | **Implementasi & unit test selesai (8/8 `pytest` lulus); menunggu uji lapangan 20 nota asli.** Prompt *few-shot* JSON terstruktur dan ekstraktor multi-provider (`gemini-2.5-flash` utama + fallback `groq` dan `huggingface`) telah terpasang dan lolos uji *mock* (`test_scan_receipt_gemini_success`, `test_scan_receipt_blurry_returns_422`, `test_scan_receipt_fallback_from_gemini_429_to_groq`). Bukti: `ai-service/app/services/receipt_scanner.py`, `ai-service/tests/test_api.py`. | Untuk mengantisipasi batas kuota *free tier* Gemini API, ditambahkan mekanisme rotasi key dan fallback otomatis ke Groq. Selain itu, contoh foto nota asli supplier AGS masih menunggu pengiriman dari PIC UMKM sehingga uji akurasi 20 nota lapangan dijadwalkan pada tahap pengujian akhir. |
| **W7 REST API FastAPI untuk serving model dan scan nota** | Endpoint online sesuai kontrak API, menolak input salah dengan kode error jelas, dan dapat dicoba lewat Swagger. | **Implementasi lokal, Swagger/OpenAPI, & Dockerfile selesai; menunggu deployment publik.** Tiga endpoint (`/health`, `/predict`, `/scan-receipt`) tervalidasi Pydantic dengan autentikasi `X-API-Key`, dokumentasi `openapi.json`, serta Dockerfile port `7860` siap Hugging Face Spaces. Bukti: `ai-service/app/main.py`, `ai-service/openapi.json`, `ai-service/Dockerfile`. | Deployment publik ke Hugging Face Spaces dan integrasi mode `live` dengan `core-api` dijadwalkan bersama setelah mentoring dan finalisasi secrets API key. |
| **T4 Ringkasan stok mingguan dengan Gemini (Tambahan)** | Satu klik menghasilkan ringkasan kondisi stok dan rekomendasi mingguan. | **Ditunda (di luar cakupan MVP saat ini).** | Tim sepakat memprioritaskan seluruh fitur wajib (Main Quest W5–W14) agar jadwal selesai tepat waktu sebelum 20 Desember 2026; fitur T4 dicatat sebagai saran pengembangan lanjutan. |

---

## 3. Baris Tabel Bagian 4 (Checklist Teknis dan Bukti — Gen AI)

| LP / jenis quest | List Tech Stack | Status | Lokasi bukti |
| :--- | :--- | :--- | :--- |
| Gen AI / Main Quest | Menjelaskan permasalahan yang mau diselesaikan oleh model yang akan dibuat di README. | **Terpenuhi.** | `ai-service/README.md` bagian 1. |
| Gen AI / Main Quest | Membangun model AI yang disesuaikan dengan keadaan data yang disediakan oleh tim Data Science. | **Terpenuhi.** | `ai-service/app/services/calendar_features.py` & `ai-service/training/train_forecast.py` (21 fitur aman sesuai `pemakaian_ayam_harian.csv`). |
| Gen AI / Main Quest | Menerapkan tahapan *preprocessing* data sebelum digunakan oleh model AI. | **Terpenuhi.** | `ai-service/app/services/forecaster.py` (imputasi *same-weekday mean*, *lag/rolling* bebas leakage, aturan Minggu = 0) & `ai-service/README.md` bagian 3. |
| Gen AI / Main Quest | Mencantumkan sumber setiap dataset, library, maupun API yang digunakan di README. | **Terpenuhi.** | `ai-service/README.md` bagian 2. |
| Gen AI / Main Quest | Membangun fitur tambahan generatif AI yang memanfaatkan API model proprietary (Gemini, dll.). | **Terpenuhi (uji *mock* lulus; uji nota lapangan menyusul).** | `ai-service/app/services/receipt_scanner.py` (`gemini-2.5-flash` utama + fallback `groq`). |
| Gen AI / Main Quest | Membandingkan minimal 2 model atau konfigurasi dengan metrik yang sama, menuliskan tabel perbandingan & alasan pemilihan model terbaik di README. | **Terpenuhi.** | `ai-service/README.md` bagian 4 & `ai-service/training/W5_Forecasting_Comparison_RF_vs_LSTM.ipynb`. |
| Gen AI / Main Quest | Bekerja sama dengan tim Full-Stack dalam mengembangkan REST API menggunakan FastAPI untuk serving model AI secara online. | **Sebagian terpenuhi (siap deploy).** | `ai-service/app/main.py`, `ai-service/Dockerfile`, `ai-service/CONTRACT.md` (menunggu deploy Hugging Face Spaces & koneksi `live` ke `core-api`). |
| Gen AI / Side Quest | Menerapkan teknik untuk meningkatkan kinerja model (*hyperparameter tuning*) dan menuliskan pengaruhnya di README. | **Terpenuhi.** | `ai-service/training/train_forecast.py` (`RandomizedSearchCV` + `TimeSeriesSplit(5)`) & `ai-service/README.md` bagian 4. |
| Gen AI / Side Quest | Menguji model pada data uji yang disisihkan dengan metrik sesuai jenis tugasnya (`MAE`, `RMSE`) dan menuliskan hasilnya di README. | **Terpenuhi.** | `ai-service/training/evaluation_results.json` & `ai-service/README.md` bagian 4. |
| Gen AI / Side Quest | Menyusun prompt terstruktur (*few-shot* & JSON mode) agar hasil konsisten. | **Terpenuhi.** | `ai-service/app/services/receipt_scanner.py` (`RECEIPT_SYSTEM_PROMPT`). |
| Gen AI / Side Quest | Menyepakati kontrak API bersama tim Full-Stack, menangani input tidak valid & batas kuota API, serta menyediakan dokumentasi Swagger/OpenAPI. | **Terpenuhi.** | `ai-service/openapi.json`, `ai-service/CONTRACT.md`, `ai-service/app/schemas.py`, `ai-service/tests/test_api.py`. |

---

## 4. Masukan Bagian 5 (Ringkasan Pengujian dan Evaluasi — Porsi Next-Gen AI)

### Baris Tabel Pengujian Next-Gen AI

| Alur / aspek diuji | Skenario dan hasil diharapkan | Hasil aktual / bukti | Kendala / tindak lanjut |
| :--- | :--- | :--- | :--- |
| **Model Forecasting (W5)** | Melatih dan mengevaluasi `Baseline DOW 28`, `Fallback 7 Hari`, `Random Forest` (default & tuned), `HistGradientBoosting` (default & tuned), `MLP`, dan `LSTM` pada `test` (62 hari) & `Nov 2026` (30 hari) dengan MAE/RMSE serta aturan `min >= 0` dan `Minggu = 0`. | **Lulus.** `hist_gradient_boosting_tuned` meraih MAE Test `24,956` (RMSE `39,157`) dan Nov 2026 MAE `17,751`, lebih baik dari `baseline_dow_recent28` (`29,315`), `random_forest_default` (`26,683`), maupun `lstm_deep_learning` (`93,113`). Seluruh prediksi `>= 0` dan hari Minggu `0,0`. Bukti: `ai-service/training/evaluation_results.json` & `W5_Forecasting_Comparison_RF_vs_LSTM.ipynb`. | Tidak ada kendala pada pipeline; model `hist_gradient_boosting_tuned` dikemas ke `artifacts/forecast_model.joblib` (v1.1.0). |
| **Endpoint FastAPI & Auth (W7)** | Menguji `GET /health`, `POST /predict`, dan `POST /scan-receipt` (tanpa API key → `401`, horizon `8` → `422`, `history_30d` dengan `is_missing` & Minggu, file non-gambar → `400`). | **Lulus (8/8 test `pytest`).** Seluruh status kode, validasi Pydantic, imputasi hari kosong, dan aturan Minggu = 0 berjalan sesuai kontrak. Bukti: `ai-service/tests/test_api.py`. | Menunggu deploy ke Hugging Face Spaces untuk pengujian integrasi `live` dengan `core-api`. |
| **Scan Nota Gemini & Fallback (W6)** | Menguji skenario *mock* JSON valid Gemini, gambar buram/bukan nota (`422`), serta fallback otomatis ke Groq saat Gemini mengembalikan `429`. | **Lulus pada unit test *mock*.** Pengujian lapangan terhadap 20 nota jelas + 5 buram + 5 tulisan tangan + 1 bukan nota dijadwalkan setelah foto nota asli dari AGS diterima. | Menunggu foto nota asli supplier AGS dari PIC UMKM untuk evaluasi akurasi >= 80%. |

### Sub-bagian "Hasil Next-Gen AI" (Siap Salin)

> Pada tahap W5, tim Next-Gen AI membangun pipeline *forecasting* pemakaian ayam harian menggunakan 21 fitur aman tanpa *data leakage* (fitur kalender, siklikal, *lag* 1–28 hari, *rolling statistics*, serta penanda kalender akademik UNY dan penutupan gerbang kampus). Evaluasi pada data uji kronologis `test` (1 Oktober–1 Desember 2026, 62 hari) menunjukkan bahwa penyetelan hyperparameter berbasis `TimeSeriesSplit(5)` menurunkan MAE `HistGradientBoostingRegressor` dari `27,626` menjadi `24,956` potong (RMSE `39,157`), mengungguli `random_forest_default` (`26,683`), `baseline_dow_recent28` Data Science (`29,315`), `mlp_neural_net` (`31,067`), `fallback_7_hari_buka` (`49,915`), dan model *deep learning* `lstm_deep_learning` (`93,113`). Pada subset stok fisik aktual November 2026 (30 hari), `hist_gradient_boosting_tuned` mencapai MAE `17,751` potong (dibanding baseline `20,925`) dengan jaminan `min_pred = 0,0` dan seluruh prediksi hari Minggu `0,0`.
>
> Pada tahap W6 dan W7, tim mengembangkan layanan REST API FastAPI (`GET /health`, `POST /predict`, `POST /scan-receipt`) dengan autentikasi `X-API-Key`, dokumentasi OpenAPI (`ai-service/openapi.json`), serta fitur *scan* nota menggunakan *few-shot prompt* JSON terstruktur pada Gemini API (`gemini-2.5-flash`) yang dilengkapi fallback otomatis ke Groq dan Hugging Face saat terjadi batas kuota `429` atau *timeout*. Seluruh 8 skenario pengujian otomatis `pytest` lulus, sementara deployment publik ke Hugging Face Spaces dan pengujian akurasi 20 foto nota lapangan dijadwalkan pada fase integrasi bersama tim Full-Stack.

---

## 5. Baris Tabel Bagian 6 (Data, Model, & API yang Digunakan — Porsi Next-Gen AI)

| Dataset / sumber | Jenis data | Fungsi dalam proyek | Izin / keterbatasan |
| :--- | :--- | :--- | :--- |
| **`data-science/data/processed/pemakaian_ayam_harian.csv`** (1.065 baris, olahan tim DS dari D'Retail & SO Nov 2026) | **Primer UMKM + Estimasi Terkalibrasi** | Melatih dan mengevaluasi model *forecasting* pemakaian ayam harian (W5) dengan 21 fitur aman. | Data di luar November 2026 merupakan estimasi terkalibrasi omzet (`Rp15.532,20/potong`); performa LSTM terbatas karena ukuran seri harian ~1.003 baris, sehingga *tree ensemble* dipilih untuk produksi. |
| **Google Gemini API (`gemini-2.5-flash`) & Groq Vision API (`llama-4-scout-17b-16e-instruct`)** | **API Model Generatif Eksternal (Free Tier)** | Ekstraksi JSON terstruktur foto nota pembelian supplier ayam (W6). | Menggunakan kuota *free tier*; dibatasi dengan ukuran gambar max 5 MB, *rate limiter* di `core-api`, rotasi key, dan fallback otomatis Gemini → Groq → Hugging Face. |
