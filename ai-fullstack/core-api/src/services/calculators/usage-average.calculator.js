const { addDays, enumerateDates, isSunday } = require('../../utils/date.util');

/**
 * Pure calculator untuk penyusunan history_30d dan perhitungan fallback 7 hari buka (W11).
 * ATURAN: Tanpa I/O, tanpa DB, tanpa process.env, tanpa new Date() implisit.
 * - Tanggal Minggu tanpa data -> pemakaian_ayam: 0, is_missing: false.
 * - Tanggal hari buka tanpa data (mis. celah 2-5 Des) -> pemakaian_ayam: null, is_missing: true.
 * - Rata-rata fallback hanya menghitung hari buka (pemakaian_ayam > 0).
 */

function buildHistory30d(asOfDate, unifiedRows = [], windowDays = 30) {
  const startDate = addDays(asOfDate, -windowDays);
  const endDate = addDays(asOfDate, -1);
  const dates = enumerateDates(startDate, endDate);

  const rowByDate = new Map(
    unifiedRows.map((row) => [row.tanggal, row])
  );

  return dates.map((date) => {
    const existing = rowByDate.get(date);
    if (existing !== undefined && existing.pemakaian_ayam !== null && existing.pemakaian_ayam !== undefined) {
      return {
        date,
        pemakaian_ayam: Number(existing.pemakaian_ayam),
        is_missing: false,
      };
    }

    if (isSunday(date)) {
      return {
        date,
        pemakaian_ayam: 0,
        is_missing: false,
      };
    }

    return {
      date,
      pemakaian_ayam: null,
      is_missing: true,
    };
  });
}

function calculateFallbackAvg7d(openDayRows = []) {
  const validValues = openDayRows
    .map((row) => Number(row.pemakaian_ayam))
    .filter((val) => Number.isFinite(val) && val > 0);

  if (validValues.length === 0) {
    return 0;
  }

  const sum = validValues.reduce((acc, val) => acc + val, 0);
  return Number((sum / validValues.length).toFixed(2));
}

function buildFallbackPredictions(asOfDate, horizonDays, fallbackAvg7d) {
  const avg = Number(fallbackAvg7d) || 0;
  const startDate = addDays(asOfDate, 1);
  const endDate = addDays(asOfDate, Number(horizonDays));
  const dates = enumerateDates(startDate, endDate);

  let openDaysCount = 0;
  const predictions = dates.map((date) => {
    if (isSunday(date)) {
      return { date, predicted_usage: 0 };
    }
    openDaysCount += 1;
    return { date, predicted_usage: avg };
  });

  const predictedUsageSum = Number((avg * openDaysCount).toFixed(2));

  return {
    predictions,
    open_days_count: openDaysCount,
    predicted_usage_sum: predictedUsageSum,
  };
}

module.exports = {
  buildHistory30d,
  calculateFallbackAvg7d,
  buildFallbackPredictions,
};
