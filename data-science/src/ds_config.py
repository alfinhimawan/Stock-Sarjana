"""
Konfigurasi bersama modul Data Science StokSarjana (Tim A26-CS281).

Satu sumber untuk konstanta yang dipakai pipeline (`build_ds_deliverables.py`)
dan dasbor (`dashboard/app.py`), supaya rentang kalender dan urutan potongan
tidak perlu ditulis dua kali.

Rentang periode mengikuti Kalender Akademik UNY resmi (SK Rektor
20.1/UN34/II/2023, 31.1/UN34/III/2024, 18.2/UN34/V/2025, 3.13/UN34/V/2026)
dan tanggal resmi Ramadhan/Idul Fitri pemerintah (SKB 3 Menteri).
"""

from __future__ import annotations

RANDOM_STATE = 42
SERVICE_LEVEL_Z = 1.645  # Service level 95% (one-tailed Z)
POTONG_PER_EKOR_KARKAS = 9  # Pola kiriman 2:2:2:2:1 pada data pembelian
POTONG_PER_PACK_DADA_LEMBUT = 20
KELIPATAN_PEMBULATAN_SS = 10  # Safety stock total dibulatkan ke atas ke kelipatan 10 potong

NAMA_HARI_ID = {
    0: "Senin",
    1: "Selasa",
    2: "Rabu",
    3: "Kamis",
    4: "Jumat",
    5: "Sabtu",
    6: "Minggu",
}

ORDER_POTONGAN = [
    "Dada Tulang",
    "Paha Atas",
    "Paha Bawah",
    "Sayap",
    "Menthok",
    "Dada Lembut",
]
POTONGAN_KARKAS = ORDER_POTONGAN[:5]
LABEL_TOTAL = "Semua Potongan Ayam (Total)"

# 1 Ramadhan s.d. hari terakhir cuti bersama Idul Fitri
RAMADHAN_RANGES = [
    ("2024-03-12", "2024-04-15"),
    ("2025-03-01", "2025-04-07"),
    ("2026-02-19", "2026-03-24"),
]

# Hari pertama PKKMB universitas s.d. 14 hari setelah awal kuliah gasal
PKKMB_RANGES = [
    ("2024-08-05", "2024-08-26"),
    ("2025-08-04", "2025-08-25"),
    ("2026-08-18", "2026-09-07"),
]

# Sehari setelah UAS berakhir s.d. sehari sebelum kuliah semester berikutnya
LIBUR_SEMESTER_RANGES = [
    ("2023-12-23", "2024-02-11"),
    ("2024-06-22", "2024-08-11"),
    ("2024-12-21", "2025-02-09"),
    ("2025-06-21", "2025-08-10"),
    ("2025-11-29", "2026-02-08"),
    ("2026-05-30", "2026-08-23"),
    ("2026-12-12", "2027-02-07"),  # UAS gasal selesai 11 Des 2026, kuliah genap mulai 8 Feb 2027
]

TANGGAL_PENUTUPAN_GERBANG = "2026-06-01"
SABTU_TUTUP_2026 = ("2026-06-13", "2026-10-10")


def in_ranges(tgl: str, ranges: list[tuple[str, str]]) -> bool:
    """True bila tanggal `YYYY-MM-DD` berada di salah satu rentang (inklusif)."""
    return any(awal <= tgl <= akhir for awal, akhir in ranges)


def label_periode(tgl: str, is_buka: int) -> str:
    """Label periode akademik dengan urutan prioritas yang sama di pipeline dan dasbor."""
    if is_buka == 0:
        return "tutup_operasional"
    if in_ranges(tgl, RAMADHAN_RANGES):
        return "ramadhan_lebaran"
    if in_ranges(tgl, PKKMB_RANGES):
        return "pkkmb_awal_gasal"
    if in_ranges(tgl, LIBUR_SEMESTER_RANGES):
        return "libur_semester"
    return "kuliah_aktif"
