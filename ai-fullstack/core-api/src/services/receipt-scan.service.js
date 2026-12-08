const {
  AI_FEATURES,
  AI_LOG_STATUSES,
  ERROR_CODES,
} = require('../config/constants');
const defaultItemRepository = require('../repositories/item.repository');
const { createAiLogService } = require('./ai-log.service');
const { createAiServiceClient } = require('../integrations');
const { mapErrorToAiLogStatus } = require('../integrations/ai-error.mapper');
const { matchReceiptItems } = require('./calculators/receipt-item-matcher');
const { extractImageMetadata } = require('../utils/file.util');
const { isValidDateString, isFutureDate, todayWib } = require('../utils/date.util');
const AppError = require('../utils/app-error');

function createReceiptScanService(deps = {}) {
  const itemRepository = deps.itemRepository || defaultItemRepository;
  const aiLogService = deps.aiLogService || createAiLogService(deps);
  const aiClient = deps.aiClient || createAiServiceClient();
  const getToday = deps.getToday || todayWib;

  /**
   * Memindai foto nota lewat ai-service dan menghasilkan DRAF saja (TIDAK menyimpan stok).
   * Stok baru tersimpan saat koordinator mengonfirmasi lewat POST /api/v1/stock-in.
   */
  async function scanReceipt(user, file) {
    const imageMeta = extractImageMetadata(file);
    if (!imageMeta) {
      throw AppError.badRequest('File foto nota tidak valid.');
    }

    const startedAt = Date.now();
    let aiResponse;

    try {
      aiResponse = await aiClient.scanReceipt(file);
    } catch (err) {
      const latencyMs = Date.now() - startedAt;
      await aiLogService.recordLog({
        feature: AI_FEATURES.RECEIPT_SCAN,
        status: mapErrorToAiLogStatus(err),
        latencyMs,
        requestMeta: imageMeta,
        errorCode: err.code || ERROR_CODES.AI_SERVICE_UNAVAILABLE,
        errorMessage: err.message,
        createdBy: user.id,
      });
      throw err;
    }

    const latencyMs = Date.now() - startedAt;

    if (!aiResponse || !Array.isArray(aiResponse.items)) {
      const badRespErr = AppError.badGateway(
        'Format respons hasil pemindaian nota tidak valid. Silakan isi manual.',
        ERROR_CODES.AI_BAD_RESPONSE
      );
      await aiLogService.recordLog({
        feature: AI_FEATURES.RECEIPT_SCAN,
        status: AI_LOG_STATUSES.INVALID_RESPONSE,
        latencyMs,
        modelName: aiResponse ? aiResponse.model_name || null : null,
        requestMeta: imageMeta,
        responsePayload: aiResponse || null,
        errorCode: badRespErr.code,
        errorMessage: badRespErr.message,
        createdBy: user.id,
      });
      throw badRespErr;
    }

    if (aiResponse.items.length === 0) {
      const unreadableErr = AppError.unprocessable(
        'Nota tidak terbaca atau tidak ditemukan daftar pembelian. Silakan isi manual.',
        ERROR_CODES.RECEIPT_UNREADABLE
      );
      await aiLogService.recordLog({
        feature: AI_FEATURES.RECEIPT_SCAN,
        status: AI_LOG_STATUSES.UNREADABLE,
        latencyMs,
        modelName: aiResponse.model_name || null,
        requestMeta: imageMeta,
        responsePayload: aiResponse,
        errorCode: unreadableErr.code,
        errorMessage: unreadableErr.message,
        createdBy: user.id,
      });
      throw unreadableErr;
    }

    const masterItems = await itemRepository.findAllActive();
    const matched = matchReceiptItems(aiResponse.items, masterItems);
    const warnings = [...matched.warnings];

    let receiptDate = null;
    if (aiResponse.receipt_date) {
      const candidate = String(aiResponse.receipt_date).slice(0, 10);
      if (isValidDateString(candidate) && !isFutureDate(candidate, getToday())) {
        receiptDate = candidate;
      } else {
        warnings.push(
          'Tanggal pada nota tidak valid atau di masa depan; mohon pilih tanggal masuk secara manual.'
        );
      }
    }

    if (matched.items.length === 0) {
      warnings.push(
        'Tidak ada potongan ayam yang dikenali dari foto nota. Mohon periksa atau isi manual.'
      );
    }

    const aiLog = await aiLogService.recordLog({
      feature: AI_FEATURES.RECEIPT_SCAN,
      status: AI_LOG_STATUSES.SUCCESS,
      latencyMs,
      modelName: aiResponse.model_name || null,
      requestMeta: imageMeta,
      responsePayload: aiResponse,
      createdBy: user.id,
    });

    return {
      ai_log_id: aiLog ? aiLog.id : null,
      model_name: aiResponse.model_name || null,
      draft: {
        supplier_name: aiResponse.supplier_name || null,
        receipt_date: receiptDate,
        items: matched.items,
        ignored_items: matched.ignored_items,
      },
      warnings,
    };
  }

  return {
    scanReceipt,
  };
}

module.exports = {
  createReceiptScanService,
};
