const { FORECAST_HISTORY_DAYS, FALLBACK_OPEN_DAYS } = require('../config/constants');
const defaultDsUsageRepository = require('../repositories/ds-usage.repository');
const { addDays } = require('../utils/date.util');
const {
  buildHistory30d,
  calculateFallbackAvg7d,
} = require('./calculators/usage-average.calculator');

function createUsageHistoryService(deps = {}) {
  const dsUsageRepository = deps.dsUsageRepository || defaultDsUsageRepository;

  async function getHistory30d(asOfDate, client = null) {
    const startDate = addDays(asOfDate, -FORECAST_HISTORY_DAYS);
    const endDate = addDays(asOfDate, -1);

    const unifiedRows = await dsUsageRepository.findUnifiedUsageInRange(
      { startDate, endDate },
      client
    );

    return buildHistory30d(asOfDate, unifiedRows, FORECAST_HISTORY_DAYS);
  }

  async function getFallbackAverage7d(asOfDate, client = null) {
    const yesterday = addDays(asOfDate, -1);
    const openDayRows = await dsUsageRepository.findLastOpenDaysUsage(
      { beforeOrOnDate: yesterday, limit: FALLBACK_OPEN_DAYS },
      client
    );

    return {
      fallback_avg_7d: calculateFallbackAvg7d(openDayRows),
      sample_days: openDayRows.length,
    };
  }

  return {
    getHistory30d,
    getFallbackAverage7d,
  };
}

module.exports = {
  createUsageHistoryService,
};
