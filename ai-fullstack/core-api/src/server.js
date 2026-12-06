const { env } = require('./config/env');
const logger = require('./config/logger');
const { closePool } = require('./config/db');
const createApp = require('./app');

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(
    { port: env.port, env: env.nodeEnv, ai_mode: env.aiServiceMode },
    'StokSarjana core-api berjalan'
  );
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Menerima sinyal shutdown, menutup server...');

  server.close(async (closeErr) => {
    if (closeErr) {
      logger.error({ err: closeErr }, 'Gagal menutup HTTP server dengan bersih');
    }

    try {
      await closePool();
      logger.info('Koneksi pool PostgreSQL ditutup');
      process.exit(closeErr ? 1 : 0);
    } catch (dbErr) {
      logger.error({ err: dbErr }, 'Gagal menutup koneksi pool PostgreSQL');
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

module.exports = server;
