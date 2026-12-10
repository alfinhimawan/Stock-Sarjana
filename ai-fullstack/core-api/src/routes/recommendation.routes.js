const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createAiRateLimiter } = require('../middlewares/rate-limit.middleware');
const recommendationValidator = require('../validators/recommendation.validator');
const { createRecommendationController } = require('../controllers/recommendation.controller');

function createRecommendationRoutes(options = {}) {
  const router = express.Router();
  const recommendationController = createRecommendationController(options.recommendationDeps);
  const aiRateLimiter = createAiRateLimiter(options.aiRateLimit);

  router.use(authMiddleware);
  router.get(
    '/purchase',
    aiRateLimiter,
    validate(recommendationValidator.purchase),
    recommendationController.getPurchase
  );
  router.get('/', validate(recommendationValidator.list), recommendationController.list);

  return router;
}

module.exports = createRecommendationRoutes;
