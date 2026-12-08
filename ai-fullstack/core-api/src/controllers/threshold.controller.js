const { ok } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createThresholdService } = require('../services/threshold.service');

function createThresholdController(thresholdDeps = {}) {
  const thresholdService = createThresholdService(thresholdDeps);

  const list = asyncHandler(async (_req, res) => {
    const result = await thresholdService.getThresholds();
    return ok(res, result);
  });

  const update = asyncHandler(async (req, res) => {
    const result = await thresholdService.updateThreshold(req.user, req.params.key, req.body);
    return ok(res, result);
  });

  const reset = asyncHandler(async (req, res) => {
    const result = await thresholdService.resetThreshold(req.user, req.params.key);
    return ok(res, result);
  });

  return {
    list,
    update,
    reset,
  };
}

module.exports = {
  createThresholdController,
};
