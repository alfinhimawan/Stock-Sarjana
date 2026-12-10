const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const openingValidator = require('../validators/opening.validator');
const { movementsList, usageHistoryQuery } = require('../validators/common.validator');
const { createStockController } = require('../controllers/stock.controller');

function createStockRoutes(stockDeps = {}) {
  const router = express.Router();
  const stockController = createStockController(stockDeps);

  router.use(authMiddleware);
  router.get('/opening', stockController.getOpening);
  router.put('/opening', validate(openingValidator.upsert), stockController.upsertOpening);
  router.get('/balance', stockController.getBalance);
  router.get('/movements', validate(movementsList), stockController.listMovements);
  router.get('/usage-history', validate(usageHistoryQuery), stockController.getUsageHistory);

  return router;
}

module.exports = createStockRoutes;
