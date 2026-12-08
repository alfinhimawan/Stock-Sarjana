const {
  AI_FEATURES,
  AI_LOG_STATUSES,
  DEFAULT_HORIZON_DAYS,
  ERROR_CODES,
  RECOMMENDATION_SOURCES,
} = require('../config/constants');
const defaultThresholdRepository = require('../repositories/threshold.repository');
const defaultRecommendationRepository = require('../repositories/recommendation.repository');
const { createStockBalanceService } = require('./stock-balance.service');
const { createUsageHistoryService } = require('./usage-history.service');
const { createAiLogService } = require('./ai-log.service');
const { createAiServiceClient } = require('../integrations');
const { mapErrorToAiLogStatus } = require('../integrations/ai-error.mapper');
const { buildFallbackPredictions } = require('./calculators/usage-average.calculator');
const {
  sumPredictions,
  calculatePurchaseRecommendation,
} = require('./calculators/purchase-recommendation.calculator');
const AppError = require('../utils/app-error');
const { todayWib } = require('../utils/date.util');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination.util');

const FALLBACK_WARNING_MESSAGE =
  'Layanan prediksi sedang tidak tersedia. Ditampilkan perkiraan cadangan rata-rata 7 hari buka terakhir.';

function validatePredictResponse(aiResponse, expectedHorizon) {
  if (!aiResponse || !Array.isArray(aiResponse.predictions) || aiResponse.predictions.length === 0) {
    throw AppError.badGateway('Respons prediksi AI tidak memiliki array predictions yang valid.');
  }

  if (aiResponse.predictions.length < expectedHorizon) {
    throw AppError.badGateway('Jumlah hari prediksi dari layanan AI kurang dari horizon yang diminta.');
  }

  for (const point of aiResponse.predictions) {
    if (
      !point ||
      typeof point.date !== 'string' ||
      typeof point.predicted_usage !== 'number' ||
      !Number.isFinite(point.predicted_usage) ||
      point.predicted_usage < 0
    ) {
      throw AppError.badGateway('Format nilai prediksi harian dari layanan AI tidak valid.');
    }
  }
}

function createRecommendationService(deps = {}) {
  const thresholdRepository = deps.thresholdRepository || defaultThresholdRepository;
  const recommendationRepository = deps.recommendationRepository || defaultRecommendationRepository;
  const stockBalanceService = deps.stockBalanceService || createStockBalanceService(deps);
  const usageHistoryService = deps.usageHistoryService || createUsageHistoryService(deps);
  const aiLogService = deps.aiLogService || createAiLogService(deps);
  const aiClient = deps.aiClient || createAiServiceClient();
  const getToday = deps.getToday || todayWib;

  async function getPurchaseRecommendation(user, query = {}) {
    const horizonDays = Number(query.horizon_days) || DEFAULT_HORIZON_DAYS;
    const asOfDate = getToday();

    const [balanceResult, totalThreshold, history30d] = await Promise.all([
      stockBalanceService.getBalances(),
      thresholdRepository.findTotal(),
      usageHistoryService.getHistory30d(asOfDate),
    ]);

    const currentStock = Number(balanceResult.total);
    const safetyStock = totalThreshold ? Number(totalThreshold.min_stock) : 100;

    const requestMeta = {
      as_of_date: asOfDate,
      horizon_days: horizonDays,
      history_from: history30d[0] ? history30d[0].date : null,
      history_to: history30d.length > 0 ? history30d[history30d.length - 1].date : null,
      missing_days: history30d.filter((d) => d.is_missing).length,
    };

    const startedAt = Date.now();
    let source = RECOMMENDATION_SOURCES.FORECAST;
    let predictions = [];
    let predictedUsageSum = 0;
    let fallbackAvg7d = null;
    let warning = null;
    let modelName = null;
    let modelVersion = null;
    let aiLogId = null;

    try {
      const aiResponse = await aiClient.predict({
        as_of_date: asOfDate,
        horizon_days: horizonDays,
        history_30d: history30d,
      });

      validatePredictResponse(aiResponse, horizonDays);

      const latencyMs = Date.now() - startedAt;
      modelName = aiResponse.model_name || null;
      modelVersion = aiResponse.model_version || null;
      predictions = aiResponse.predictions.slice(0, horizonDays).map((point) => ({
        date: point.date,
        predicted_usage: Number(point.predicted_usage),
      }));
      predictedUsageSum = sumPredictions(predictions);

      const aiLog = await aiLogService.recordLog({
        feature: AI_FEATURES.FORECAST,
        status: AI_LOG_STATUSES.SUCCESS,
        latencyMs,
        modelName,
        modelVersion,
        requestMeta,
        responsePayload: aiResponse,
        createdBy: user.id,
      });
      aiLogId = aiLog ? aiLog.id : null;
    } catch (err) {
      const latencyMs = Date.now() - startedAt;
      const logStatus = mapErrorToAiLogStatus(err);

      const aiLog = await aiLogService.recordLog({
        feature: AI_FEATURES.FORECAST,
        status: logStatus,
        latencyMs,
        requestMeta,
        errorCode: err.code || ERROR_CODES.AI_SERVICE_UNAVAILABLE,
        errorMessage: err.message || 'Gagal menghubungi layanan prediksi AI.',
        createdBy: user.id,
      });
      aiLogId = aiLog ? aiLog.id : null;

      // Jalur fallback resmi W11: rata-rata 7 hari buka terakhir x hari non-Minggu horizon
      source = RECOMMENDATION_SOURCES.FALLBACK_7D;
      const fallbackInfo = await usageHistoryService.getFallbackAverage7d(asOfDate);
      fallbackAvg7d = fallbackInfo.fallback_avg_7d;
      const fallbackCalc = buildFallbackPredictions(asOfDate, horizonDays, fallbackAvg7d);
      predictions = fallbackCalc.predictions;
      predictedUsageSum = fallbackCalc.predicted_usage_sum;
      warning = FALLBACK_WARNING_MESSAGE;
    }

    const formula = calculatePurchaseRecommendation({
      predictedUsageSum,
      safetyStock,
      currentStock,
    });

    const saved = await recommendationRepository.create({
      asOfDate,
      horizonDays,
      source,
      predictedUsageSum: formula.predicted_usage_sum,
      safetyStock: formula.safety_stock,
      currentStock: formula.current_stock,
      recommendedQty: formula.recommended_qty,
      fallbackAvg7d,
      aiLogId,
      createdBy: user.id,
    });

    const response = {
      id: saved ? saved.id : null,
      as_of_date: asOfDate,
      horizon_days: horizonDays,
      recommended_qty: formula.recommended_qty,
      unit: 'potong',
      source,
      model_name: modelName,
      model_version: modelVersion,
      formula: {
        predicted_usage_sum: formula.predicted_usage_sum,
        safety_stock: formula.safety_stock,
        current_stock: formula.current_stock,
      },
      predictions,
      fallback_avg_7d: fallbackAvg7d,
      ai_log_id: aiLogId,
    };

    if (warning) {
      response.warning = warning;
    }

    return response;
  }

  async function listRecommendations(query = {}) {
    const { page, limit, offset } = parsePagination(query);
    const { rows, total } = await recommendationRepository.findPaginated({ limit, offset });

    return {
      rows,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  return {
    getPurchaseRecommendation,
    listRecommendations,
  };
}

module.exports = {
  FALLBACK_WARNING_MESSAGE,
  createRecommendationService,
};
