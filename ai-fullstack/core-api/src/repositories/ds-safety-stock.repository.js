const { query } = require('../config/db');

/**
 * READ-ONLY repository untuk tabel ds_safety_stock_parameter milik tim Data Science.
 * DILARANG keras melakukan INSERT/UPDATE/DELETE pada tabel ds_* dari kode aplikasi.
 */

async function findAll(client = null) {
  const result = await query(
    `
      SELECT
        nama_bahan,
        tingkat,
        proporsi_persen::DOUBLE PRECISION AS proporsi_persen,
        rata_rata_harian::DOUBLE PRECISION AS rata_rata_harian,
        safety_stock_statistik,
        safety_stock_rekomendasi,
        catatan_operasional
      FROM ds_safety_stock_parameter
      ORDER BY
        CASE WHEN tingkat = 'total_agregat' THEN 0 ELSE 1 END ASC,
        nama_bahan ASC
    `,
    [],
    client
  );
  return result.rows;
}

async function findTotal(client = null) {
  const result = await query(
    `
      SELECT
        nama_bahan,
        tingkat,
        safety_stock_rekomendasi,
        catatan_operasional
      FROM ds_safety_stock_parameter
      WHERE nama_bahan = 'Semua Potongan Ayam (Total)'
        AND tingkat = 'total_agregat'
      LIMIT 1
    `,
    [],
    client
  );
  return result.rows[0] || null;
}

async function findPerItem(client = null) {
  const result = await query(
    `
      SELECT
        nama_bahan,
        tingkat,
        safety_stock_rekomendasi,
        catatan_operasional
      FROM ds_safety_stock_parameter
      WHERE tingkat = 'per_potongan'
      ORDER BY nama_bahan ASC
    `,
    [],
    client
  );
  return result.rows;
}

module.exports = {
  findAll,
  findTotal,
  findPerItem,
};
