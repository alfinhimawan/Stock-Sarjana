const { ok, created, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createStockOutService } = require('../services/stock-out.service');

function createStockOutController(stockOutDeps = {}) {
  const stockOutService = createStockOutService(stockOutDeps);

  const create = asyncHandler(async (req, res) => {
    const result = await stockOutService.createStockOut(req.user, req.body);
    return created(res, result);
  });

  const list = asyncHandler(async (req, res) => {
    const { rows, meta } = await stockOutService.listStockOut(req.query);
    return paginated(res, rows, meta);
  });

  const getById = asyncHandler(async (req, res) => {
    const record = await stockOutService.getStockOutById(req.params.id);
    return ok(res, record);
  });

  return {
    create,
    list,
    getById,
  };
}

module.exports = {
  createStockOutController,
};
