const { ok, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createStockOpeningService } = require('../services/stock-opening.service');
const { createStockBalanceService } = require('../services/stock-balance.service');
const { createUsageHistoryService } = require('../services/usage-history.service');

function createStockController(stockDeps = {}) {
  const stockOpeningService = createStockOpeningService(stockDeps);
  const stockBalanceService = createStockBalanceService(stockDeps);
  const usageHistoryService = createUsageHistoryService(stockDeps);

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

  const getUsageHistory = asyncHandler(async (req, res) => {
    const result = await usageHistoryService.getRecentUsageHistory({
      days: req.query.days,
    });
    return ok(res, result);
  });

  return {
    getOpening,
    upsertOpening,
    getBalance,
    listMovements,
    getUsageHistory,
  };
}

module.exports = {
  createStockController,
};
