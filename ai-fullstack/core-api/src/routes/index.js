const express = require('express');
const createHealthRoutes = require('./health.routes');
const createDocsRoutes = require('./docs.routes');
const createAuthRoutes = require('./auth.routes');
const createItemRoutes = require('./item.routes');
const createStockRoutes = require('./stock.routes');
const createStockInRoutes = require('./stock-in.routes');
const createStockOutRoutes = require('./stock-out.routes');
const createThresholdRoutes = require('./threshold.routes');
const createOpnameRoutes = require('./opname.routes');
const createRecommendationRoutes = require('./recommendation.routes');
const createReceiptRoutes = require('./receipt.routes');

function createApiRouter(options = {}) {
  const router = express.Router();

  router.use('/health', createHealthRoutes(options.healthDeps));
  router.use('/', createDocsRoutes());
  router.use(
    '/auth',
    createAuthRoutes({
      authDeps: options.authDeps,
      loginRateLimit: options.loginRateLimit,
    })
  );
  router.use('/items', createItemRoutes(options.itemDeps));
  router.use('/stock', createStockRoutes(options.stockDeps));
  router.use('/stock-in', createStockInRoutes(options.stockInDeps));
  router.use('/stock-out', createStockOutRoutes(options.stockOutDeps));
  router.use('/thresholds', createThresholdRoutes(options.thresholdDeps));
  router.use('/opname', createOpnameRoutes(options.opnameDeps));
  router.use(
    '/recommendations',
    createRecommendationRoutes({
      recommendationDeps: options.recommendationDeps,
      aiRateLimit: options.aiRateLimit,
    })
  );
  router.use(
    '/receipts',
    createReceiptRoutes({
      receiptDeps: options.receiptDeps,
      aiRateLimit: options.aiRateLimit,
    })
  );

  return router;
}

module.exports = createApiRouter;
