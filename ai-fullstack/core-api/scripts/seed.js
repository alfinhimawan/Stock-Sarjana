const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const SEEDS_DIR = path.resolve(__dirname, '../db/seeds');
const SEED_FILES = ['001_items.sql', '002_thresholds_from_ds.sql'];

function createPgClient(databaseUrl) {
  const useSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');
  return new Client({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });
}

async function runSeeds(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum diatur. Isi ai-fullstack/core-api/.env terlebih dahulu.');
  }

  const client = createPgClient(databaseUrl);
  await client.connect();

  try {
    await client.query('BEGIN');
    for (const filename of SEED_FILES) {
      const filePath = path.join(SEEDS_DIR, filename);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Menjalankan seed ${filename}...`);
      await client.query(sql);
    }
    await client.query('COMMIT');

    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*)::INTEGER FROM items) AS items,
        (SELECT COUNT(*)::INTEGER FROM stock_thresholds) AS stock_thresholds
    `);

    const summary = counts.rows[0];
    console.log('Seed aplikasi berhasil dijalankan:', summary);
    return summary;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  runSeeds()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal menjalankan seed:', err.message);
      process.exit(1);
    });
}

module.exports = {
  SEEDS_DIR,
  SEED_FILES,
  runSeeds,
};
