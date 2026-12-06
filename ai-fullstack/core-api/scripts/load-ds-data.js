const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const DS_SQL_DIR = path.resolve(__dirname, '../../../data-science/sql');
const DS_SQL_FILES = ['01_schema_postgresql.sql', '02_seed_data_postgresql.sql'];

function createPgClient(databaseUrl) {
  const useSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');
  return new Client({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });
}

async function loadDsData(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum diatur. Isi ai-fullstack/core-api/.env terlebih dahulu.');
  }

  for (const filename of DS_SQL_FILES) {
    const filePath = path.join(DS_SQL_DIR, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Berkas SQL Data Science tidak ditemukan: ${filePath}`);
    }
  }

  const client = createPgClient(databaseUrl);
  await client.connect();

  try {
    for (const filename of DS_SQL_FILES) {
      const filePath = path.join(DS_SQL_DIR, filename);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Menjalankan ${filename}...`);
      await client.query(sql);
    }

    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*)::INTEGER FROM ds_pemakaian_ayam_harian) AS ds_pemakaian_ayam_harian,
        (SELECT COUNT(*)::INTEGER FROM ds_safety_stock_parameter) AS ds_safety_stock_parameter,
        (SELECT COUNT(*)::INTEGER FROM ds_stok_potongan_harian) AS ds_stok_potongan_harian,
        (SELECT COUNT(*)::INTEGER FROM ds_pembelian_supplier) AS ds_pembelian_supplier
    `);

    const summary = counts.rows[0];
    console.log('Data Science SQL berhasil dimuat (idempotent):', summary);
    return summary;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  loadDsData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal memuat data DS:', err.message);
      process.exit(1);
    });
}

module.exports = {
  DS_SQL_DIR,
  DS_SQL_FILES,
  loadDsData,
};
