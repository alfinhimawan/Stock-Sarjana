const { Pool } = require('pg');
const { env } = require('./env');
const logger = require('./logger');

let poolInstance = null;

function shouldUseSsl(connectionString) {
  if (!connectionString) return false;
  return (
    connectionString.includes('sslmode=require') ||
    connectionString.includes('neon.tech') ||
    env.isProduction
  );
}

function getPool() {
  if (!poolInstance) {
    const connectionString = env.isTest && env.databaseUrlTest ? env.databaseUrlTest : env.databaseUrl;

    poolInstance = new Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    poolInstance.on('error', (err) => {
      logger.error({ err }, 'Unexpected PostgreSQL idle client error');
    });
  }

  return poolInstance;
}

async function query(text, params = [], client = null) {
  const executor = client || getPool();
  return executor.query(text, params);
}

async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      logger.error({ err: rollbackErr }, 'Gagal melakukan ROLLBACK transaksi database');
    }
    throw err;
  } finally {
    client.release();
  }
}

async function checkDbHealth() {
  try {
    await getPool().query('SELECT 1 AS ok');
    return { status: 'ok' };
  } catch (err) {
    logger.warn({ err: { message: err.message, code: err.code } }, 'Database health check gagal');
    return { status: 'down' };
  }
}

async function closePool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

module.exports = {
  getPool,
  query,
  withTransaction,
  checkDbHealth,
  closePool,
};
