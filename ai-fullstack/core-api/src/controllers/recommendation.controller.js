const { ok, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createRecommendationService } = require('../services/recommendation.service');

function createRecommendationController(recommendationDeps = {}) {
  const recommendationService = createRecommendationService(recommendationDeps);

  const getPurchase = asyncHandler(async (req, res) => {
    const result = await recommendationService.getPurchaseRecommendation(req.user, req.query);
    return ok(res, result);
  });

  const list = asyncHandler(async (req, res) => {
    const { rows, meta } = await recommendationService.listRecommendations(req.query);
    return paginated(res, rows, meta);
  });

  return {
    getPurchase,
    list,
  };
}

module.exports = {
  createRecommendationController,
};
