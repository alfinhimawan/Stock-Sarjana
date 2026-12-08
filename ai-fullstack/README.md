# 🚀 StokSarjana — AI Full-Stack (`ai-fullstack`)

[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)

> **Ruang Kerja AI Full-Stack:** _Payung layanan Backend (`core-api`) dan Frontend (`web-client`) StokSarjana_  
> Proyek Capstone Tim **A26-CS281** — Program **Asah led by Dicoding**

---

## 📑 Daftar Isi

- [Tentang Ruang Kerja](#-tentang-ruang-kerja)
- [Sub-Proyek](#-sub-proyek)
- [Tautan Layanan Live](#-tautan-layanan-live)
- [Pola Komunikasi & Pemisahan Tanggung Jawab](#-pola-komunikasi--pemisahan-tanggung-jawab)
- [Menjalankan Full-Stack Secara Lokal](#-menjalankan-full-stack-secara-lokal)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Ruang Kerja

Folder `ai-fullstack/` menaungi dua aplikasi yang sepenuhnya terpisah (*decoupled*) namun bekerja sebagai satu kesatuan produk operasional **Ayam Geprek Sarjana (AGS)**:

1. **`core-api/`** — REST API Express (`/api/v1`) dengan arsitektur *Layered MVC*, database PostgreSQL Neon, autentikasi JWT, transaksi terkunci anti-stok negatif, dan jembatan orkestrasi menuju `ai-service`.
2. **`web-client/`** — Antarmuka web responsif (React + Vite + Tailwind CSS + Recharts) yang hanya berkomunikasi dengan `core-api` melalui HTTP JSON dan `multipart/form-data`.

---

## 📂 Sub-Proyek

| Direktori | Stack Utama | Dokumentasi Lengkap |
| :-------- | :---------- | :------------------ |
| [`core-api/`](./core-api) | Node.js 22, Express, PostgreSQL (`pg`), Joi, JWT, Jest, Swagger UI | [`core-api/README.md`](./core-api/README.md) |
| [`web-client/`](./web-client) | React 18, Vite 6, Tailwind CSS, Recharts, Axios, React Router v6 | [`web-client/README.md`](./web-client/README.md) |

---

## 🌐 Tautan Layanan Live

- **Frontend (`web-client`):** [https://stock-sarjana.vercel.app](https://stock-sarjana.vercel.app)
- **Backend (`core-api`):** [https://stock-sarjana-api.vercel.app/api/v1/health](https://stock-sarjana-api.vercel.app/api/v1/health)
- **Swagger UI (Kontrak API):** [https://stock-sarjana-api.vercel.app/api/v1/docs](https://stock-sarjana-api.vercel.app/api/v1/docs)

---

## 🔗 Pola Komunikasi & Pemisahan Tanggung Jawab

```text
web-client (Browser)  ──[ HTTPS + Bearer JWT ]──▶  core-api (/api/v1)  ──[ SQL ]──▶  Neon PostgreSQL
                                                           │
                                                  [ HTTP + X-API-Key ]
                                                           ▼
                                                  ai-service (FastAPI)
```

- `web-client` **tidak pernah** mengakses database langsung dan **tidak pernah** memanggil `ai-service` atau Gemini API secara langsung.
- `core-api` adalah satu-satunya pintu masuk data, otorisasi, validasi bisnis, dan pencatatan audit (`ai_request_logs`, `purchase_recommendations`, `stock_in`, `stock_out`, `stock_opname`).

---

## 🛠️ Menjalankan Full-Stack Secara Lokal

Buka dua terminal terpisah dari root repositori:

```bash
# Terminal 1 — Backend (http://localhost:3000/api/v1)
cd ai-fullstack/core-api
npm install && cp .env.example .env
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd ai-fullstack/web-client
npm install && cp .env.example .env
npm run dev
```

Untuk pengujian dan verifikasi kualitas kode:

```bash
# Backend lint + 18 suite test (79 test)
cd ai-fullstack/core-api && npm run lint && npm test

# Frontend lint + production build
cd ai-fullstack/web-client && npm run lint && npm run build
```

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
