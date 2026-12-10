# Katalog Kode Error — StokSarjana Core API (`/api/v1`)

Seluruh respons galat mengikuti amplop JSON tunggal:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": [
      { "field": "items[0].quantity", "message": "Jumlah harus bilangan bulat lebih dari 0." }
    ],
    "request_id": "a1b2c3d4-..."
  }
}
```

## Daftar Kode Error Resmi

| Kode Error | HTTP Status | Kondisi Pemicu |
|---|---:|---|
| `VALIDATION_ERROR` | `400` | Input body/query/params tidak valid menurut skema Joi, format JSON rusak, atau `item_id` tidak ditemukan. |
| `INSUFFICIENT_STOCK` | `400` | Permintaan stok keluar melebihi sisa stok terkini (`details: { item_id, current_stock, requested }`). |
| `FILE_TOO_LARGE` | `400` | Ukuran foto nota unggahan melebihi batas `5 MB`. |
| `UNSUPPORTED_FILE_TYPE` | `400` | Tipe file unggahan bukan `image/jpeg`, `image/png`, atau `image/webp`. |
| `INVALID_CREDENTIALS` | `401` | Username atau kata sandi login salah (pesan identik, tidak membedakan mana yang salah). |
| `UNAUTHENTICATED` | `401` | Header `Authorization: Bearer <JWT>` kosong, rusak, atau tidak valid. |
| `TOKEN_EXPIRED` | `401` | Token JWT sudah kedaluwarsa. |
| `NOT_FOUND` | `404` | Endpoint atau data transaksi/opname/ambang batas tidak ditemukan. |
| `RECEIPT_UNREADABLE` | `422` | Foto nota terlalu buram, bukan nota pembelian, atau tidak memiliki daftar item (arahkan ke isi manual). |
| `TOO_MANY_REQUESTS` | `429` | Batas percobaan login pada `POST /api/v1/auth/login` terlampaui. |
| `AI_QUOTA_EXCEEDED` | `429` | Batas kuota pemanggilan layanan AI (`ai-service` / rate limiter endpoint AI) terlampaui. |
| `INTERNAL_ERROR` | `500` | Kesalahan tak terduga di server (stack trace & SQL tidak pernah dibocorkan di production). |
| `AI_BAD_RESPONSE` | `502` | Respons JSON dari `ai-service` tidak sesuai skema kontrak. |
| `AI_SERVICE_UNAVAILABLE` | `503` | `ai-service` sedang tidak dapat dihubungi, model belum dimuat, atau merespons 5xx. |
| `AI_SERVICE_TIMEOUT` | `504` | Waktu tunggu panggilan ke `ai-service` melampaui timeout (`AI_PREDICT_TIMEOUT_MS` / `AI_SCAN_TIMEOUT_MS`). |

> **Catatan khusus W11 (`GET /api/v1/recommendations/purchase`):** Kegagalan `ai-service` (timeout/5xx/unavailable/invalid response) **tidak** mengembalikan error HTTP ke frontend; `core-api` mencatat kegagalan di `ai_request_logs` lalu tetap mengembalikan **HTTP `200`** dengan `source: "fallback_7d"` dan pesan `warning` Bahasa Indonesia.
