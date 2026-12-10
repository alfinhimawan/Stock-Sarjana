const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const { createAiRateLimiter } = require('../middlewares/rate-limit.middleware');
const uploadImageMiddleware = require('../middlewares/upload-image.middleware');
const { createReceiptController } = require('../controllers/receipt.controller');

function createReceiptRoutes(options = {}) {
  const router = express.Router();
  const receiptController = createReceiptController(options.receiptDeps);
  const aiRateLimiter = createAiRateLimiter(options.aiRateLimit);

  router.use(authMiddleware);
  router.post('/scan', aiRateLimiter, uploadImageMiddleware, receiptController.scan);

  return router;
}

module.exports = createReceiptRoutes;
