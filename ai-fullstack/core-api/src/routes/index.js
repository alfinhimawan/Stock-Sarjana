const express = require('express');
const createHealthRoutes = require('./health.routes');
const createAuthRoutes = require('./auth.routes');
const createItemRoutes = require('./item.routes');
const createStockRoutes = require('./stock.routes');
const createStockInRoutes = require('./stock-in.routes');
const createStockOutRoutes = require('./stock-out.routes');

function createApiRouter(options = {}) {
  const router = express.Router();

  router.use('/health', createHealthRoutes(options.healthDeps));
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

  return router;
}

module.exports = createApiRouter;
