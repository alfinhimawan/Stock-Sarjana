const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');
const { todayWib } = require('../src/utils/date.util');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function createPgClient(databaseUrl) {
  const useSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');
  return new Client({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });
}

/**
 * Mengisi data demo berlabel is_dummy = true untuk keperluan demo/testing UI.
 * Wajib dibersihkan sebelum uji koordinator/final melalui `npm run db:purge-demo`.
 */
async function seedDemoData(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum diatur. Isi ai-fullstack/core-api/.env terlebih dahulu.');
  }

  const client = createPgClient(databaseUrl);
  await client.connect();

  try {
    await client.query('BEGIN');

    const userRes = await client.query('SELECT id FROM users ORDER BY created_at ASC LIMIT 1');
    if (userRes.rows.length === 0) {
      throw new Error('Belum ada akun koordinator. Jalankan npm run db:create-coordinator lebih dahulu.');
    }
    const userId = userRes.rows[0].id;

    const itemsRes = await client.query('SELECT id, code FROM items ORDER BY sort_order ASC');
    if (itemsRes.rows.length < 6) {
      throw new Error('Master 6 potongan ayam belum terisi. Jalankan npm run db:seed lebih dahulu.');
    }

    const today = todayWib();

    const stockInHeader = await client.query(
      `
        INSERT INTO stock_in (entry_date, supplier_name, source, note, is_dummy, created_by)
        VALUES ($1, 'Demo Supplier Ayam AGS', 'manual', 'Data demo (is_dummy=true)', true, $2)
        RETURNING id
      `,
      [today, userId]
    );

    for (const item of itemsRes.rows) {
      await client.query(
        `
          INSERT INTO stock_in_items (stock_in_id, item_id, quantity, total_price)
          VALUES ($1, $2, 50, 750000)
        `,
        [stockInHeader.rows[0].id, item.id]
      );
    }

    const stockOutHeader = await client.query(
      `
        INSERT INTO stock_out (usage_date, shift, note, is_dummy, created_by)
        VALUES ($1, 1, 'Pemakaian demo Shift 1 (is_dummy=true)', true, $2)
        RETURNING id
      `,
      [today, userId]
    );

    for (const item of itemsRes.rows) {
      await client.query(
        `
          INSERT INTO stock_out_items (stock_out_id, item_id, quantity)
          VALUES ($1, $2, 20)
        `,
        [stockOutHeader.rows[0].id, item.id]
      );
    }

    await client.query('COMMIT');
    console.log('Data demo berlabel is_dummy=true berhasil dibuat. Hapus via npm run db:purge-demo.');
    return {
      stock_in_id: stockInHeader.rows[0].id,
      stock_out_id: stockOutHeader.rows[0].id,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  seedDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal mengisi data demo:', err.message);
      process.exit(1);
    });
}

module.exports = {
  seedDemoData,
};
