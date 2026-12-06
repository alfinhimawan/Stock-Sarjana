-- ============================================================================
-- Skema Database Data Science - StokSarjana (Tim A26-CS281)
-- Target DBMS: PostgreSQL 15+ (Neon Serverless Postgres)
-- PIC: Muhamad Anggara Ramadhan & Afzaal Mawla Syamsher Ulhaq (Data Science)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ds_pemakaian_ayam_harian (
    tanggal DATE PRIMARY KEY,
    is_buka SMALLINT NOT NULL CHECK (is_buka IN (0, 1)),
    omset NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (omset >= 0),
    jumlah_transaksi INTEGER NOT NULL DEFAULT 0 CHECK (jumlah_transaksi >= 0),
    avg_sales NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (avg_sales >= 0),
    pemakaian_estimasi_omset INTEGER NOT NULL DEFAULT 0 CHECK (pemakaian_estimasi_omset >= 0),
    pemakaian_aktual_fisik INTEGER NOT NULL DEFAULT -1,
    pemakaian_ayam INTEGER NOT NULL CHECK (pemakaian_ayam >= 0),
    sumber_pemakaian VARCHAR(40) NOT NULL,
    tahun SMALLINT NOT NULL,
    bulan SMALLINT NOT NULL CHECK (bulan BETWEEN 1 AND 12),
    hari_ke SMALLINT NOT NULL CHECK (hari_ke BETWEEN 0 AND 6),
    nama_hari VARCHAR(10) NOT NULL,
    periode_akademik VARCHAR(30) NOT NULL,
    is_akhir_pekan SMALLINT NOT NULL CHECK (is_akhir_pekan IN (0, 1)),
    is_libur_nasional_cuti SMALLINT NOT NULL CHECK (is_libur_nasional_cuti IN (0, 1)),
    is_ramadhan_lebaran SMALLINT NOT NULL CHECK (is_ramadhan_lebaran IN (0, 1)),
    is_pkkmb_awal_gasal SMALLINT NOT NULL CHECK (is_pkkmb_awal_gasal IN (0, 1)),
    is_libur_semester SMALLINT NOT NULL CHECK (is_libur_semester IN (0, 1)),
    is_kuliah_aktif SMALLINT NOT NULL CHECK (is_kuliah_aktif IN (0, 1)),
    is_setelah_penutupan_gerbang SMALLINT NOT NULL CHECK (is_setelah_penutupan_gerbang IN (0, 1)),
    is_sabtu_tutup_2026 SMALLINT NOT NULL CHECK (is_sabtu_tutup_2026 IN (0, 1)),
    dow_sin NUMERIC(9, 6) NOT NULL DEFAULT 0,
    dow_cos NUMERIC(9, 6) NOT NULL DEFAULT 0,
    month_sin NUMERIC(9, 6) NOT NULL DEFAULT 0,
    month_cos NUMERIC(9, 6) NOT NULL DEFAULT 0,
    lag_1 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_2 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_3 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_14 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_28 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_std_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_14 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_30 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    baseline_dow_train NUMERIC(8, 2) NOT NULL DEFAULT 0,
    baseline_dow_recent28 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    fallback_7_hari_buka NUMERIC(8, 2) NOT NULL DEFAULT 0,
    split_set VARCHAR(10) NOT NULL CHECK (split_set IN ('train', 'val', 'test'))
);

CREATE TABLE IF NOT EXISTS ds_stok_potongan_harian (
    tanggal DATE NOT NULL,
    bahan VARCHAR(30) NOT NULL,
    stok_awal_buku INTEGER NOT NULL,
    stok_awal_bersih INTEGER NOT NULL,
    masuk_sup_lo INTEGER NOT NULL CHECK (masuk_sup_lo >= 0),
    keluar_shift_1 INTEGER NOT NULL CHECK (keluar_shift_1 >= 0),
    keluar_shift_2 INTEGER NOT NULL CHECK (keluar_shift_2 >= 0),
    keluar_buku INTEGER NOT NULL CHECK (keluar_buku >= 0),
    stok_akhir_buku INTEGER NOT NULL,
    stok_akhir_fisik_bersih INTEGER NOT NULL,
    pemakaian_aktual_fisik INTEGER NOT NULL CHECK (pemakaian_aktual_fisik >= 0),
    selisih_pencatatan_dapur INTEGER NOT NULL,
    flag_anomali VARCHAR(40) NOT NULL,
    PRIMARY KEY (tanggal, bahan)
);

CREATE TABLE IF NOT EXISTS ds_pembelian_supplier (
    id SERIAL PRIMARY KEY,
    timestamp_input TIMESTAMP NOT NULL,
    tanggal DATE NOT NULL,
    nama_bahan VARCHAR(30) NOT NULL,
    jumlah_masuk INTEGER NOT NULL CHECK (jumlah_masuk > 0),
    satuan VARCHAR(10) NOT NULL,
    jenis_masuk VARCHAR(40) NOT NULL,
    is_ayam SMALLINT NOT NULL CHECK (is_ayam IN (0, 1))
);

CREATE TABLE IF NOT EXISTS ds_safety_stock_parameter (
    nama_bahan VARCHAR(40) PRIMARY KEY,
    tingkat VARCHAR(20) NOT NULL,
    proporsi_persen NUMERIC(5, 2) NOT NULL,
    rata_rata_harian NUMERIC(7, 2) NOT NULL,
    std_deviasi_harian NUMERIC(7, 2) NOT NULL,
    maksimum_harian INTEGER NOT NULL,
    service_level_persen NUMERIC(5, 2) NOT NULL,
    lead_time_hari NUMERIC(4, 2) NOT NULL,
    safety_stock_statistik INTEGER NOT NULL,
    safety_stock_rekomendasi INTEGER NOT NULL,
    rop_pagi_pra_supplier INTEGER NOT NULL,
    rata_rata_stok_akhir_nov2026 NUMERIC(7, 1) NOT NULL,
    faktor_pkkmb NUMERIC(4, 2) NOT NULL,
    faktor_libur_ramadhan NUMERIC(4, 2) NOT NULL,
    catatan_operasional TEXT NOT NULL
);

CREATE OR REPLACE VIEW v_rekonsiliasi_bulanan AS
SELECT
    TO_CHAR(tanggal, 'YYYY-MM') AS bulan,
    COUNT(*) FILTER (WHERE is_buka = 1) AS hari_buka,
    SUM(omset) AS total_omset,
    SUM(jumlah_transaksi) AS total_transaksi,
    SUM(pemakaian_ayam) AS total_pemakaian_ayam,
    ROUND(AVG(pemakaian_ayam) FILTER (WHERE is_buka = 1), 2) AS rata_pemakaian_hari_buka
FROM ds_pemakaian_ayam_harian
GROUP BY TO_CHAR(tanggal, 'YYYY-MM')
ORDER BY bulan;

CREATE OR REPLACE VIEW v_fallback_7hari_terakhir AS
SELECT
    ROUND(AVG(pemakaian_ayam), 2) AS rata_rata_pemakaian_7_hari_buka
FROM (
    SELECT pemakaian_ayam
    FROM ds_pemakaian_ayam_harian
    WHERE is_buka = 1
    ORDER BY tanggal DESC
    LIMIT 7
) sub;
