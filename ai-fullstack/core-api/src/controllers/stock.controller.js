const { ok, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createStockOpeningService } = require('../services/stock-opening.service');
const { createStockBalanceService } = require('../services/stock-balance.service');

function createStockController(stockDeps = {}) {
  const stockOpeningService = createStockOpeningService(stockDeps);
  const stockBalanceService = createStockBalanceService(stockDeps);

  const getOpening = asyncHandler(async (_req, res) => {
    const items = await stockOpeningService.getOpening();
    return ok(res, items);
  });

  const upsertOpening = asyncHandler(async (req, res) => {
    const items = await stockOpeningService.upsertOpening(req.user, req.body);
    return ok(res, items);
  });

  const getBalance = asyncHandler(async (_req, res) => {
    const result = await stockBalanceService.getBalanceWithAlerts();
    return ok(res, result);
  });

  const listMovements = asyncHandler(async (req, res) => {
    const { rows, meta } = await stockBalanceService.listMovements(req.query);
    return paginated(res, rows, meta);
  });

  return {
    getOpening,
    upsertOpening,
    getBalance,
    listMovements,
  };
}

module.exports = {
  createStockController,
};
