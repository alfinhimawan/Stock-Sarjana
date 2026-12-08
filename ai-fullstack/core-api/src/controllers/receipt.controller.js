const { ok } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createReceiptScanService } = require('../services/receipt-scan.service');

function createReceiptController(receiptDeps = {}) {
  const receiptScanService = createReceiptScanService(receiptDeps);

  const scan = asyncHandler(async (req, res) => {
    const result = await receiptScanService.scanReceipt(req.user, req.file);
    return ok(res, result);
  });

  return {
    scan,
  };
}

module.exports = {
  createReceiptController,
};
