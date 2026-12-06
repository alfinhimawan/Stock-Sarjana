const { ok, created, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createStockInService } = require('../services/stock-in.service');

function createStockInController(stockInDeps = {}) {
  const stockInService = createStockInService(stockInDeps);

  const create = asyncHandler(async (req, res) => {
    const result = await stockInService.createStockIn(req.user, req.body);
    return created(res, result);
  });

  const list = asyncHandler(async (req, res) => {
    const { rows, meta } = await stockInService.listStockIn(req.query);
    return paginated(res, rows, meta);
  });

  const getById = asyncHandler(async (req, res) => {
    const record = await stockInService.getStockInById(req.params.id);
    return ok(res, record);
  });

  const summary = asyncHandler(async (req, res) => {
    const result = await stockInService.getStockInSummary(req.query);
    return ok(res, result);
  });

  return {
    create,
    list,
    getById,
    summary,
  };
}

module.exports = {
  createStockInController,
};
