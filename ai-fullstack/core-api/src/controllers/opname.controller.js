const { ok, created, paginated } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createOpnameService } = require('../services/opname.service');

function createOpnameController(opnameDeps = {}) {
  const opnameService = createOpnameService(opnameDeps);

  const create = asyncHandler(async (req, res) => {
    const result = await opnameService.createOpname(req.user, req.body);
    return created(res, result);
  });

  const list = asyncHandler(async (req, res) => {
    const { rows, meta } = await opnameService.listOpname(req.query);
    return paginated(res, rows, meta);
  });

  const getByBatchId = asyncHandler(async (req, res) => {
    const result = await opnameService.getOpnameByBatchId(req.params.batchId);
    return ok(res, result);
  });

  return {
    create,
    list,
    getByBatchId,
  };
}

module.exports = {
  createOpnameController,
};
