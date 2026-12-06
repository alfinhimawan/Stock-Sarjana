const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function createPgClient(databaseUrl) {
  const useSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');
  return new Client({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });
}

async function purgeDemoData(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum diatur. Isi ai-fullstack/core-api/.env terlebih dahulu.');
  }

  const client = createPgClient(databaseUrl);
  await client.connect();

  try {
    await client.query('BEGIN');

    // stock_in_items dan stock_out_items terhapus otomatis lewat ON DELETE CASCADE
    const deletedStockIn = await client.query('DELETE FROM stock_in WHERE is_dummy = true');
    const deletedStockOut = await client.query('DELETE FROM stock_out WHERE is_dummy = true');

    await client.query('COMMIT');

    const summary = {
      deleted_stock_in: deletedStockIn.rowCount,
      deleted_stock_out: deletedStockOut.rowCount,
    };
    console.log('Data dummy (is_dummy = true) berhasil dihapus:', summary);
    return summary;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  purgeDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal menghapus data dummy:', err.message);
      process.exit(1);
    });
}

module.exports = {
  purgeDemoData,
};
