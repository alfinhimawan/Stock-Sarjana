import {
  formatDayMonthId,
  formatMonthFullId,
  formatMonthYearId,
  formatShortDateId,
  getDayNameId,
  getDayOfWeekIndex,
} from './format';

/**
 * Menggabungkan riwayat pemakaian harian aktual dari core-api (v_daily_usage_unified)
 * dengan titik prediksi rekomendasi beli untuk grafik Rekomendasi Beli.
 */
export function buildLiveForecastChart(usageHistory = [], historyDays = 7, predictions = [], fallbackBase) {
  const clampedHistory = Math.max(7, Math.min(30, Number(historyDays) || 7));
  const recentRows = usageHistory.slice(-clampedHistory);

  if (recentRows.length === 0) {
    return {
      ...fallbackBase,
      predictionCount: Math.max(3, predictions?.length || 3),
    };
  }

  const historyPoints = recentRows.map((row, idx) => {
    const isLastActual = idx === recentRows.length - 1;
    const val = Math.max(0, Number(row.usage) || 0);
    return {
      isoDate: row.date,
      date: formatDayMonthId(row.date),
      fullDate: formatShortDateId(row.date),
      actual: val,
      predicted: isLastActual ? val : null,
      isPrediction: false,
    };
  });

  const livePredPoints =
    Array.isArray(predictions) && predictions.length > 0
      ? predictions.map((point) => ({
          isoDate: point.date,
          date: formatDayMonthId(point.date),
          fullDate: formatShortDateId(point.date),
          actual: null,
          predicted: Math.round(Number(point.predicted_usage) || 0),
          isPrediction: true,
        }))
      : fallbackBase.points.filter((point) => point.isPrediction);

  const combined = [...historyPoints, ...livePredPoints];
  const anchorLabel = historyPoints[historyPoints.length - 1]?.date || fallbackBase.todayLabel;
  const lastPredLabel = livePredPoints[livePredPoints.length - 1]?.date || fallbackBase.lastPredLabel;

  return {
    ...fallbackBase,
    points: combined,
    todayLabel: anchorLabel,
    lastPredLabel,
    predictionCount: livePredPoints.length,
  };
}

/**
 * Membangun data Dasbor Analisis langsung dari riwayat pemakaian aktual Neon DB
 * (v_daily_usage_unified) untuk rentang: '1w', '1m', '3m', 'ytd', '1y'.
 */
export function buildLiveAnalyticsTimeframe(usageHistory = [], rangeKey = '1m') {
  if (!Array.isArray(usageHistory) || usageHistory.length === 0) {
    return null;
  }

  const sorted = [...usageHistory].sort((a, b) => a.date.localeCompare(b.date));

  // 1) Rentang Harian: 1Mgg (7 hari) & 1Bln (30 hari)
  if (rangeKey === '1w' || rangeKey === '1m') {
    const days = rangeKey === '1w' ? 7 : 30;
    const slice = sorted.slice(-days);
    const prevSlice = sorted.slice(-(days * 2), -days);

    const series = slice.map((row) => {
      const dow = getDayOfWeekIndex(row.date);
      const isOffPeriod =
        dow === 0 ||
        dow === 6 ||
        Boolean(row.is_weekend) ||
        Boolean(row.is_holiday) ||
        Boolean(row.is_semester_break);
      const usage = Math.max(0, Number(row.usage) || 0);
      return {
        key: row.date,
        label: formatDayMonthId(row.date, days === 30),
        fullLabel: `${getDayNameId(row.date)}, ${formatShortDateId(row.date)}`,
        subLabel:
          row.academic_period || (isOffPeriod ? 'Akhir Pekan / Libur' : 'Hari Aktif Kuliah'),
        dayName: getDayNameId(row.date),
        usage,
        period: isOffPeriod ? 'libur' : 'kuliah',
      };
    });

    const openDays = series.filter((s) => s.usage > 0);
    const avg =
      openDays.length > 0
        ? Math.round(openDays.reduce((acc, s) => acc + s.usage, 0) / openDays.length)
        : 0;

    const prevOpen = prevSlice.filter((r) => (Number(r.usage) || 0) > 0);
    const prevAvg =
      prevOpen.length > 0
        ? prevOpen.reduce((acc, r) => acc + (Number(r.usage) || 0), 0) / prevOpen.length
        : avg;
    const trendPct = prevAvg > 0 ? Number((((avg - prevAvg) / prevAvg) * 100).toFixed(1)) : 0;

    let peakIndex = 0;
    series.forEach((item, idx) => {
      if (item.usage >= series[peakIndex].usage) peakIndex = idx;
    });

    const firstDate = slice[0]?.date;
    const lastDate = slice[slice.length - 1]?.date;

    return {
      granularity: 'day',
      showPeriodBands: true,
      series,
      average: avg,
      avgTitle: 'Rata-rata Hari Buka',
      unitSuffix: 'potong/hari',
      peakTitle: 'Hari Paling Ramai',
      peakLabel: series[peakIndex]?.dayName || '-',
      peakUsage: series[peakIndex]?.usage || 0,
      peakIndex,
      trendPct,
      trendCompareLabel: rangeKey === '1w' ? 'vs minggu lalu' : 'vs 30 hari lalu',
      rangeLabel:
        firstDate && lastDate
          ? `${formatShortDateId(firstDate)} – ${formatShortDateId(lastDate)}`
          : '-',
      yAxisUnit: 'potong/hari',
      insightText: `Rata-rata pemakaian hari buka aktual mencapai ${avg.toLocaleString('id-ID')} potong/hari dengan puncak pada ${series[peakIndex]?.dayName || '-'} (${(series[peakIndex]?.usage || 0).toLocaleString('id-ID')} potong).`,
    };
  }

  // 2) Rentang 3 Bulan: Agregasi Mingguan (hingga 13 minggu terakhir)
  if (rangeKey === '3m') {
    const windowRows = sorted.slice(-91);
    const series = [];
    for (let idx = 0; idx < windowRows.length; idx += 7) {
      const chunk = windowRows.slice(idx, idx + 7);
      if (chunk.length === 0) continue;
      const startIso = chunk[0].date;
      const endIso = chunk[chunk.length - 1].date;
      const weekTotal = chunk.reduce((sum, r) => sum + (Number(r.usage) || 0), 0);
      const openCount = chunk.filter((r) => (Number(r.usage) || 0) > 0).length;
      series.push({
        key: `${startIso}_${endIso}`,
        label: formatDayMonthId(startIso),
        fullLabel: `${formatDayMonthId(startIso)} – ${formatShortDateId(endIso)}`,
        subLabel: `Total pemakaian 1 minggu (${openCount} hari buka)`,
        usage: weekTotal,
        period: 'kuliah',
      });
    }

    const avg =
      series.length > 0
        ? Math.round(series.reduce((acc, s) => acc + s.usage, 0) / series.length)
        : 0;
    const half = Math.max(1, Math.floor(series.length / 2));
    const firstHalfAvg =
      series.slice(0, half).reduce((acc, s) => acc + s.usage, 0) /
      Math.max(1, series.slice(0, half).length);
    const secondHalfAvg =
      series.slice(-half).reduce((acc, s) => acc + s.usage, 0) /
      Math.max(1, series.slice(-half).length);
    const trendPct =
      firstHalfAvg > 0
        ? Number((((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100).toFixed(1))
        : 0;

    let peakIndex = 0;
    series.forEach((item, idx) => {
      if (item.usage >= series[peakIndex].usage) peakIndex = idx;
    });

    const firstDate = windowRows[0]?.date;
    const lastDate = windowRows[windowRows.length - 1]?.date;

    return {
      granularity: 'week',
      showPeriodBands: false,
      series,
      average: avg,
      avgTitle: 'Rata-rata per Minggu',
      unitSuffix: 'potong/mgg',
      peakTitle: 'Minggu Paling Ramai',
      peakLabel: series[peakIndex]?.label || '-',
      peakUsage: series[peakIndex]?.usage || 0,
      peakIndex,
      trendPct,
      trendCompareLabel: 'paruh akhir vs awal 3 bln',
      rangeLabel:
        firstDate && lastDate
          ? `${formatShortDateId(firstDate)} – ${formatShortDateId(lastDate)}`
          : '-',
      yAxisUnit: 'potong/minggu',
      insightText: `Dalam ${series.length} minggu terakhir, pemakaian rata-rata aktual berada di ${avg.toLocaleString('id-ID')} potong/minggu dengan puncak pada pekan ${series[peakIndex]?.label || '-'} (${(series[peakIndex]?.usage || 0).toLocaleString('id-ID')} potong).`,
    };
  }

  // 3) Rentang YTD & 1Thn: Agregasi Bulanan
  const byMonth = new Map();
  sorted.forEach((row) => {
    const ym = row.date.slice(0, 7);
    if (!byMonth.has(ym)) {
      byMonth.set(ym, { ym, total: 0, openDays: 0, totalDays: 0 });
    }
    const bucket = byMonth.get(ym);
    const val = Math.max(0, Number(row.usage) || 0);
    bucket.total += val;
    bucket.totalDays += 1;
    if (val > 0) bucket.openDays += 1;
  });

  const allMonths = Array.from(byMonth.values()).sort((a, b) => a.ym.localeCompare(b.ym));
  const latestYear = sorted[sorted.length - 1].date.slice(0, 4);
  const selectedMonths =
    rangeKey === 'ytd'
      ? allMonths.filter((m) => m.ym.startsWith(`${latestYear}-`))
      : allMonths.slice(-12);

  const series = selectedMonths.map((bucket, idx) => {
    const [yearStr, monthStr] = bucket.ym.split('-');
    const year = Number(yearStr);
    const monthIdx = Number(monthStr) - 1;
    const isLatest = idx === selectedMonths.length - 1;
    const daysInCalendarMonth = new Date(year, monthIdx + 1, 0).getDate();
    const isPartial = isLatest && bucket.totalDays < daysInCalendarMonth;
    const dailyAvg = bucket.openDays > 0 ? Math.round(bucket.total / bucket.openDays) : 0;

    return {
      key: bucket.ym,
      label: formatMonthYearId(year, monthIdx, false),
      fullLabel: `${formatMonthFullId(monthIdx)} ${year}`,
      subLabel: isPartial
        ? `Berjalan (${bucket.openDays} hari buka • rata-rata ${dailyAvg} ptg/hari)`
        : `${bucket.openDays} hari buka • rata-rata ${dailyAvg} ptg/hari`,
      usage: bucket.total,
      dailyAvg,
      isPartial,
      period: 'kuliah',
    };
  });

  const fullMonths = series.filter((m) => !m.isPartial);
  const calcPool = fullMonths.length > 0 ? fullMonths : series;
  const avg =
    calcPool.length > 0
      ? Math.round(calcPool.reduce((acc, s) => acc + s.usage, 0) / calcPool.length)
      : 0;

  let peakIndex = 0;
  series.forEach((item, idx) => {
    if (item.usage >= series[peakIndex].usage) peakIndex = idx;
  });

  const recentPool = calcPool.slice(-3);
  const earlierPool = calcPool.slice(0, Math.max(1, calcPool.length - 3));
  const recentAvg =
    recentPool.reduce((acc, s) => acc + s.usage, 0) / Math.max(1, recentPool.length);
  const earlierAvg =
    earlierPool.reduce((acc, s) => acc + s.usage, 0) / Math.max(1, earlierPool.length);
  const trendPct =
    earlierAvg > 0 ? Number((((recentAvg - earlierAvg) / earlierAvg) * 100).toFixed(1)) : 0;

  const firstMonthKey = selectedMonths[0]?.ym;
  const lastDate = sorted[sorted.length - 1]?.date;
  const firstParts = firstMonthKey ? firstMonthKey.split('-').map(Number) : null;
  const rangeLabel =
    rangeKey === 'ytd'
      ? `1 Jan ${latestYear} – ${formatShortDateId(lastDate)}`
      : firstParts
        ? `${formatMonthYearId(firstParts[0], firstParts[1] - 1)} – ${formatShortDateId(lastDate)}`
        : '-';

  return {
    granularity: 'month',
    showPeriodBands: false,
    series,
    average: avg,
    avgTitle: 'Rata-rata per Bulan',
    unitSuffix: 'potong/bln',
    peakTitle: 'Bulan Paling Ramai',
    peakLabel: series[peakIndex]?.label || '-',
    peakUsage: series[peakIndex]?.usage || 0,
    peakIndex,
    trendPct,
    trendCompareLabel: '3 bln terakhir vs awal periode',
    rangeLabel,
    yAxisUnit: 'potong/bulan',
    insightText: `Pemakaian bulanan aktual tertinggi terjadi pada ${series[peakIndex]?.fullLabel || '-'} sebesar ${(series[peakIndex]?.usage || 0).toLocaleString('id-ID')} potong dengan rata-rata ${avg.toLocaleString('id-ID')} potong/bulan.`,
  };
}
