const { query } = require('../config/db');

/**
 * READ-ONLY repository untuk riwayat pemakaian ayam dari view gabungan
 * v_daily_usage_unified (aplikasi + ds_pemakaian_ayam_harian) serta
 * referensi pembelian supplier (WAJIB filter is_ayam = 1).
 *
 * ATURAN KERAS:
 * - DILARANG menyentuh kolom sentinel pemakaian_aktual_fisik (-1).
 * - DILARANG menulis (INSERT/UPDATE/DELETE) ke tabel ds_*.
 * - DILARANG memakai view v_fallback_7hari_terakhir untuk produksi.
 */

async function findUnifiedUsageInRange({ startDate, endDate }, client = null) {
  const result = await query(
    `
      SELECT
        TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
        pemakaian_ayam::INTEGER AS pemakaian_ayam,
        sumber
      FROM v_daily_usage_unified
      WHERE tanggal >= $1 AND tanggal <= $2
      ORDER BY tanggal ASC
    `,
    [startDate, endDate],
    client
  );
  return result.rows;
}

async function findLastOpenDaysUsage({ beforeOrOnDate, limit = 7 }, client = null) {
  const result = await query(
    `
      SELECT
        TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
        pemakaian_ayam::INTEGER AS pemakaian_ayam,
        sumber
      FROM v_daily_usage_unified
      WHERE tanggal <= $1
        AND pemakaian_ayam > 0
      ORDER BY tanggal DESC
      LIMIT $2
    `,
    [beforeOrOnDate, limit],
    client
  );
  return result.rows;
}

async function findRecentUnifiedUsage({ beforeOrOnDate, limit = 365 }, client = null) {
  const result = await query(
    `
      SELECT
        TO_CHAR(u.tanggal, 'YYYY-MM-DD') AS tanggal,
        u.pemakaian_ayam::INTEGER AS pemakaian_ayam,
        u.sumber,
        ds.periode_akademik,
        COALESCE(ds.is_kuliah_aktif, 0)::INTEGER AS is_kuliah_aktif,
        COALESCE(ds.is_akhir_pekan, 0)::INTEGER AS is_akhir_pekan,
        COALESCE(ds.is_libur_nasional_cuti, 0)::INTEGER AS is_libur_nasional_cuti,
        COALESCE(ds.is_libur_semester, 0)::INTEGER AS is_libur_semester
      FROM v_daily_usage_unified u
      LEFT JOIN ds_pemakaian_ayam_harian ds ON ds.tanggal = u.tanggal
      WHERE u.tanggal <= $1
      ORDER BY u.tanggal DESC
      LIMIT $2
    `,
    [beforeOrOnDate, limit],
    client
  );
  return result.rows;
}

async function findSupplierPurchasesChickenOnly({ dateFrom, dateTo }, client = null) {
  const conditions = ['is_ayam = 1'];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`tanggal >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`tanggal <= $${params.length}`);
  }

  const result = await query(
    `
      SELECT
        id,
        TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
        nama_bahan,
        jumlah_masuk,
        satuan,
        jenis_masuk
      FROM ds_pembelian_supplier
      WHERE ${conditions.join(' AND ')}
      ORDER BY tanggal DESC, id DESC
    `,
    params,
    client
  );
  return result.rows;
}

module.exports = {
  findUnifiedUsageInRange,
  findLastOpenDaysUsage,
  findRecentUnifiedUsage,
  findSupplierPurchasesChickenOnly,
};
