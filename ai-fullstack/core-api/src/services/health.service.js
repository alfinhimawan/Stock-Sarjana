const { env } = require('../config/env');
const { checkDbHealth } = require('../config/db');

async function defaultCheckAiHealth() {
  if (env.aiServiceMode === 'mock') {
    return 'mock';
  }
  return 'down';
}

function createHealthService(deps = {}) {
  const dbCheck = deps.checkDbHealth || checkDbHealth;
  const aiCheck = deps.checkAiHealth || defaultCheckAiHealth;

  async function getStatus() {
    const [dbResult, aiStatus] = await Promise.all([
      dbCheck().catch(() => ({ status: 'down' })),
      aiCheck().catch(() => 'down'),
    ]);

    const dbStatus = dbResult && dbResult.status === 'ok' ? 'ok' : 'down';
    const normalizedAiStatus = ['ok', 'down', 'mock'].includes(aiStatus) ? aiStatus : 'down';

    // Kegagalan AI tidak menjatuhkan health API (sesuai .antigravityrules §7.2)
    return {
      status: dbStatus === 'ok' ? 'ok' : 'degraded',
      service: 'stoksarjana-core-api',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbStatus,
        ai_service: normalizedAiStatus,
      },
    };
  }

  return { getStatus };
}

module.exports = {
  createHealthService,
};
