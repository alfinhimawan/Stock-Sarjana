const { ok } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createHealthService } = require('../services/health.service');

function createHealthController(healthDeps = {}) {
  const healthService = createHealthService(healthDeps);

  const getHealth = asyncHandler(async (_req, res) => {
    const result = await healthService.getStatus();
    return ok(res, result);
  });

  return { getHealth };
}

module.exports = {
  createHealthController,
};
