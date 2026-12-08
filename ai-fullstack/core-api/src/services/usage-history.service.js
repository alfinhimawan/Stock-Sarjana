const { FORECAST_HISTORY_DAYS, FALLBACK_OPEN_DAYS } = require('../config/constants');
const defaultDsUsageRepository = require('../repositories/ds-usage.repository');
const { addDays, todayWib } = require('../utils/date.util');
const {
  buildHistory30d,
  calculateFallbackAvg7d,
} = require('./calculators/usage-average.calculator');

function createUsageHistoryService(deps = {}) {
  const dsUsageRepository = deps.dsUsageRepository || defaultDsUsageRepository;
  const getToday = deps.getToday || todayWib;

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

  async function getRecentUsageHistory({ days = FORECAST_HISTORY_DAYS, asOfDate } = {}, client = null) {
    const clampedDays = Math.max(1, Math.min(730, Number(days) || FORECAST_HISTORY_DAYS));
    const targetDate = asOfDate || getToday();

    const rowsDesc = await dsUsageRepository.findRecentUnifiedUsage(
      { beforeOrOnDate: targetDate, limit: clampedDays },
      client
    );

    const items = [...rowsDesc].reverse().map((row) => ({
      date: row.tanggal,
      usage: Number(row.pemakaian_ayam) || 0,
      source: row.sumber || 'data_science',
      academic_period: row.periode_akademik || null,
      is_academic_active: Boolean(row.is_kuliah_aktif),
      is_weekend: Boolean(row.is_akhir_pekan),
      is_holiday: Boolean(row.is_libur_nasional_cuti),
      is_semester_break: Boolean(row.is_libur_semester),
    }));

    return {
      as_of_date: targetDate,
      days_requested: clampedDays,
      items,
    };
  }

  return {
    getHistory30d,
    getFallbackAverage7d,
    getRecentUsageHistory,
  };
}

module.exports = {
  createUsageHistoryService,
};
