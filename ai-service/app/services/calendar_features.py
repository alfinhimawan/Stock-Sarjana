"""Shared academic calendar & 21-feature definitions aligned with data-science/src/ds_config.py."""

from datetime import date
import math

SAFE_FEATURE_NAMES: list[str] = [
    "hari_ke",
    "bulan",
    "dow_sin",
    "dow_cos",
    "month_sin",
    "month_cos",
    "lag_1",
    "lag_2",
    "lag_3",
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_std_7",
    "rolling_mean_14",
    "rolling_mean_30",
    "is_akhir_pekan",
    "is_ramadhan_lebaran",
    "is_pkkmb_awal_gasal",
    "is_libur_semester",
    "is_setelah_penutupan_gerbang",
]

RAMADHAN_RANGES: list[tuple[str, str]] = [
    ("2024-03-12", "2024-04-15"),
    ("2025-03-01", "2025-04-07"),
    ("2026-02-19", "2026-03-24"),
]

PKKMB_RANGES: list[tuple[str, str]] = [
    ("2024-08-05", "2024-08-26"),
    ("2025-08-04", "2025-08-25"),
    ("2026-08-18", "2026-09-07"),
]

LIBUR_SEMESTER_RANGES: list[tuple[str, str]] = [
    ("2023-12-23", "2024-02-11"),
    ("2024-06-22", "2024-08-11"),
    ("2024-12-21", "2025-02-09"),
    ("2025-06-21", "2025-08-10"),
    ("2025-11-29", "2026-02-08"),
    ("2026-05-30", "2026-08-23"),
    ("2026-12-12", "2027-02-07"),
]

TANGGAL_PENUTUPAN_GERBANG = "2026-06-01"


def _in_ranges(tgl: str, ranges: list[tuple[str, str]]) -> bool:
    return any(awal <= tgl <= akhir for awal, akhir in ranges)


def build_calendar_features(target_date: date) -> dict[str, float]:
    """Compute calendar and cyclical features for a given date without data leakage."""
    tgl_str = target_date.isoformat()
    hari_ke = target_date.weekday()  # 0=Senin .. 6=Minggu
    bulan = target_date.month

    return {
        "hari_ke": float(hari_ke),
        "bulan": float(bulan),
        "dow_sin": math.sin(2 * math.pi * hari_ke / 7.0),
        "dow_cos": math.cos(2 * math.pi * hari_ke / 7.0),
        "month_sin": math.sin(2 * math.pi * bulan / 12.0),
        "month_cos": math.cos(2 * math.pi * bulan / 12.0),
        "is_akhir_pekan": 1.0 if hari_ke in (5, 6) else 0.0,
        "is_ramadhan_lebaran": 1.0 if _in_ranges(tgl_str, RAMADHAN_RANGES) else 0.0,
        "is_pkkmb_awal_gasal": 1.0 if _in_ranges(tgl_str, PKKMB_RANGES) else 0.0,
        "is_libur_semester": 1.0 if _in_ranges(tgl_str, LIBUR_SEMESTER_RANGES) else 0.0,
        "is_setelah_penutupan_gerbang": 1.0 if tgl_str >= TANGGAL_PENUTUPAN_GERBANG else 0.0,
    }
