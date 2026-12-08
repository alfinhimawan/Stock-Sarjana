# Scope Guard — Daftar "Yang Tidak Dikerjakan" (MVP StokSarjana)

Acuan resmi: `[Asah 2026] Project Plan - A26-CS281.docx` dan `[Asah 2026] Template Interview dan Use Case UMKM.docx`.

| Fitur Out-of-Scope | Penegakan di Arsitektur `core-api` |
|---|---|
| Integrasi API langsung ke D'Retail | Tidak ada client/scraper/webhook D'Retail; T2 (Fase P9) hanya melalui unggah file ekspor. |
| Multi-role / registrasi / CRUD user | Tabel `users` tanpa kolom `role`; tidak ada endpoint register; akun dibuat via `scripts/create-coordinator.js`. |
| Bahan baku selain ayam (Tahu, sayur, beras, minyak) | `items.category` dikunci `CHECK (category = 'ayam')`; query `ds_pembelian_supplier` wajib `WHERE is_ayam = 1`; item non-ayam pada scan nota dibuang ke `ignored_items[]`. |
| Chatbot WhatsApp / pemesanan online / barcode meja / RAG | Tidak ada modul atau endpoint terkait; dicatat hanya sebagai saran pengembangan lanjutan di Project Brief. |
| HPP, laba rugi, rasio beli-vs-omzet, laporan keuangan | `GET /stock-in/summary` hanya menampilkan jumlah potong dan total nominal pembelian. |
| Pemanggilan Gemini langsung dari `core-api` atau `web-client` | Tidak ada Gemini SDK maupun `GEMINI_API_KEY` di `core-api` atau `web-client`; seluruh panggilan AI melalui `ai-service` (FastAPI). |
| Edit/hapus transaksi stok pada MVP | Seluruh `stock_in`, `stock_out`, dan `stock_opname` bersifat *append-only* demi integritas audit. |
| Konversi ekor ↔ potong | Seluruh sistem bekerja dalam satuan `potong` utuh dengan pembulatan `CEIL`. |
| Menulis ke tabel `ds_*` dari aplikasi | Tabel `ds_*` bersifat *read-only* (hanya diisi lewat `scripts/load-ds-data.js`). |
