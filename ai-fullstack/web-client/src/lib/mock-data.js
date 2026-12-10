import {
  addDaysIso,
  formatDayMonthId,
  formatMonthFullId,
  formatMonthYearId,
  formatShortDateId,
  getDayNameId,
  getDayOfWeekIndex,
  getTodayWib,
} from './format';

/**
 * 6 potongan ayam resmi selaras tabel `items` & `ds_safety_stock_parameter`.
 * Total safety stock resmi DS = 100 (bukan penjumlahan 112).
 */
export const OFFICIAL_CHICKEN_ITEMS = [
  { id: 1, code: 'dada-tulang', name: 'Dada Tulang', unit: 'potong', dsMinStock: 23 },
  { id: 2, code: 'paha-atas', name: 'Paha Atas', unit: 'potong', dsMinStock: 22 },
  { id: 3, code: 'paha-bawah', name: 'Paha Bawah', unit: 'potong', dsMinStock: 23 },
  { id: 4, code: 'sayap', name: 'Sayap', unit: 'potong', dsMinStock: 21 },
  { id: 5, code: 'menthok', name: 'Menthok', unit: 'potong', dsMinStock: 13 },
  { id: 6, code: 'dada-lembut', name: 'Dada Lembut', unit: 'potong', dsMinStock: 10 },
];

export const DS_TOTAL_SAFETY_STOCK = 100;

export const DEFAULT_COORDINATOR_USER = {
  id: 'coord-ags-001',
  username: 'koordinator',
  display_name: 'Koordinator AGS',
  unit: 'Ayam Geprek Sarjana — Kopma UNY',
};

/**
 * Membuat data pratinjau lokal yang selalu dinamis mengikuti tanggal hari ini (WIB).
 * Dipakai hanya saat core-api belum aktif atau dalam mode pratinjau.
 */
export function buildInitialPreviewState() {
  const today = getTodayWib();
  const yesterday = addDaysIso(today, -1);
  const twoDaysAgo = addDaysIso(today, -2);

  // Stok awal per potongan (total = 99 potong, efektif mulai hari ini)
  const openingByItem = {
    1: 20, // Dada Tulang
    2: 18, // Paha Atas
    3: 22, // Paha Bawah
    4: 16, // Sayap
    5: 12, // Menthok
    6: 11, // Dada Lembut
  };

  // Threshold per potongan (default DS) + total = 100
  const thresholdsByItem = {
    1: 23,
    2: 22,
    3: 23,
    4: 21,
    5: 13,
    6: 10,
  };

  const settings = {
    effectiveDate: today,
    openingByItem,
    minStock: DS_TOTAL_SAFETY_STOCK,
    dsRecommendedMinStock: DS_TOTAL_SAFETY_STOCK,
    thresholdsByItem,
    thresholdSource: 'ds_default',
  };

  // Stok masuk: +150 hari ini (scan nota), +140 kemarin (manual)
  const stockInList = [
    {
      id: 'si-001',
      entryDate: today,
      time: '08.00',
      source: 'scan_nota',
      itemId: 1,
      itemName: 'Dada Tulang',
      quantity: 35,
      totalPrice: 525000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Scan Nota • Batch Pagi',
      createdAt: `${today}T08:00:00+07:00`,
    },
    {
      id: 'si-002',
      entryDate: today,
      time: '08.05',
      source: 'scan_nota',
      itemId: 2,
      itemName: 'Paha Atas',
      quantity: 30,
      totalPrice: 450000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Scan Nota • Batch Pagi',
      createdAt: `${today}T08:05:00+07:00`,
    },
    {
      id: 'si-003',
      entryDate: today,
      time: '08.10',
      source: 'scan_nota',
      itemId: 3,
      itemName: 'Paha Bawah',
      quantity: 35,
      totalPrice: 525000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Scan Nota • Batch Pagi',
      createdAt: `${today}T08:10:00+07:00`,
    },
    {
      id: 'si-004',
      entryDate: today,
      time: '08.15',
      source: 'manual',
      itemId: 4,
      itemName: 'Sayap',
      quantity: 25,
      totalPrice: 325000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Input manual tambahan sayap',
      createdAt: `${today}T08:15:00+07:00`,
    },
    {
      id: 'si-005',
      entryDate: today,
      time: '08.20',
      source: 'manual',
      itemId: 5,
      itemName: 'Menthok',
      quantity: 15,
      totalPrice: 210000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Input manual',
      createdAt: `${today}T08:20:00+07:00`,
    },
    {
      id: 'si-006',
      entryDate: today,
      time: '08.25',
      source: 'manual',
      itemId: 6,
      itemName: 'Dada Lembut',
      quantity: 10,
      totalPrice: 165000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Input manual',
      createdAt: `${today}T08:25:00+07:00`,
    },
    {
      id: 'si-007',
      entryDate: yesterday,
      time: '08.00',
      source: 'manual',
      itemId: 1,
      itemName: 'Dada Tulang',
      quantity: 50,
      totalPrice: 750000,
      supplierName: 'Pemasok Ayam Segar UNY',
      note: 'Belanja rutin harian',
      createdAt: `${yesterday}T08:00:00+07:00`,
    },
  ];

  // Stok keluar hari ini: Shift 1 = 85 potong, Shift 2 = 70 potong (Total = 155 potong)
  // Sisa akhir per potongan:
  // 1 Dada Tulang: 20 + 35 - 39 = 16 (< 23)
  // 2 Paha Atas:   18 + 30 - 30 = 18 (< 22)
  // 3 Paha Bawah:  22 + 35 - 33 = 24 (>= 23 aman)
  // 4 Sayap:       16 + 25 - 27 = 14 (< 21)
  // 5 Menthok:     12 + 15 - 17 = 10 (< 13)
  // 6 Dada Lembut: 11 + 10 -  9 = 12 (>= 10 aman)
  // Total = 94 potong (< 100 potong -> memicu peringatan!)
  const stockOutList = [
    {
      id: 'so-001',
      usageDate: today,
      time: '15.30',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 1,
      itemName: 'Dada Tulang',
      quantity: 19,
      remainingAfter: 16,
      note: 'Pemakaian dapur sore',
      createdAt: `${today}T15:30:00+07:00`,
    },
    {
      id: 'so-002',
      usageDate: today,
      time: '15.10',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 2,
      itemName: 'Paha Atas',
      quantity: 15,
      remainingAfter: 18,
      note: 'Pemakaian dapur sore',
      createdAt: `${today}T15:10:00+07:00`,
    },
    {
      id: 'so-003',
      usageDate: today,
      time: '14.50',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 3,
      itemName: 'Paha Bawah',
      quantity: 15,
      remainingAfter: 24,
      note: 'Pemakaian dapur sore',
      createdAt: `${today}T14:50:00+07:00`,
    },
    {
      id: 'so-004',
      usageDate: today,
      time: '14.30',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 4,
      itemName: 'Sayap',
      quantity: 12,
      remainingAfter: 14,
      note: 'Pemakaian dapur sore',
      createdAt: `${today}T14:30:00+07:00`,
    },
    {
      id: 'so-005',
      usageDate: today,
      time: '14.15',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 5,
      itemName: 'Menthok',
      quantity: 9,
      remainingAfter: 10,
      note: 'Pemakaian dapur sore',
      createdAt: `${today}T14:15:00+07:00`,
    },
    {
      id: 'so-006',
      usageDate: today,
      time: '12.00',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 1,
      itemName: 'Dada Tulang',
      quantity: 20,
      remainingAfter: 35,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T12:00:00+07:00`,
    },
    {
      id: 'so-007',
      usageDate: today,
      time: '11.45',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 2,
      itemName: 'Paha Atas',
      quantity: 15,
      remainingAfter: 33,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T11:45:00+07:00`,
    },
    {
      id: 'so-008',
      usageDate: today,
      time: '11.30',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 3,
      itemName: 'Paha Bawah',
      quantity: 18,
      remainingAfter: 39,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T11:30:00+07:00`,
    },
    {
      id: 'so-009',
      usageDate: today,
      time: '11.15',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 4,
      itemName: 'Sayap',
      quantity: 15,
      remainingAfter: 26,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T11:15:00+07:00`,
    },
    {
      id: 'so-010',
      usageDate: today,
      time: '11.00',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 5,
      itemName: 'Menthok',
      quantity: 8,
      remainingAfter: 19,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T11:00:00+07:00`,
    },
    {
      id: 'so-011',
      usageDate: today,
      time: '10.45',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 6,
      itemName: 'Dada Lembut',
      quantity: 9,
      remainingAfter: 12,
      note: 'Pemakaian dapur pagi',
      createdAt: `${today}T10:45:00+07:00`,
    },
    {
      id: 'so-012',
      usageDate: yesterday,
      time: '17.30',
      shift: 2,
      shiftLabel: 'Shift 2 (Sore)',
      itemId: 1,
      itemName: 'Dada Tulang',
      quantity: 32,
      remainingAfter: 20,
      note: 'Pesanan katering kampus',
      createdAt: `${yesterday}T17:30:00+07:00`,
    },
    {
      id: 'so-013',
      usageDate: twoDaysAgo,
      time: '12.15',
      shift: 1,
      shiftLabel: 'Shift 1 (Pagi)',
      itemId: 2,
      itemName: 'Paha Atas',
      quantity: 28,
      remainingAfter: 18,
      note: 'Pemakaian dapur pagi',
      createdAt: `${twoDaysAgo}T12:15:00+07:00`,
    },
  ];

  const opnameList = [
    {
      id: 'op-001',
      opnameDate: yesterday,
      time: '20.00',
      itemName: 'Semua Potongan (Total)',
      systemStock: 101,
      physicalStock: 99,
      difference: -2,
      status: 'tidak_balance',
      note: '2 potong rusak saat penyimpanan',
      createdAt: `${yesterday}T20:00:00+07:00`,
    },
    {
      id: 'op-002',
      opnameDate: twoDaysAgo,
      time: '20.00',
      itemName: 'Semua Potongan (Total)',
      systemStock: 112,
      physicalStock: 112,
      difference: 0,
      status: 'balance',
      note: 'Sesuai catatan sistem',
      createdAt: `${twoDaysAgo}T20:00:00+07:00`,
    },
  ];

  const recommendationHistory = [
    {
      id: 'rec-001',
      asOfDate: yesterday,
      horizonDays: 1,
      source: 'forecast',
      predictedUsage: 224,
      safetyStock: 100,
      currentStock: 99,
      recommendedQty: 225,
    },
    {
      id: 'rec-002',
      asOfDate: twoDaysAgo,
      horizonDays: 1,
      source: 'forecast',
      predictedUsage: 218,
      safetyStock: 100,
      currentStock: 112,
      recommendedQty: 206,
    },
  ];

  // Rekonsiliasi 7 hari terakhir (dinamis terhadap hari ini)
  const kitchenSamples = [210, 224, 198, 232, 245, 228, 155];
  const posSamples = [210, 222, 198, 232, 249, 228, 153];
  const reconciliationSeries = kitchenSamples.map((kitchen, idx) => {
    const iso = addDaysIso(today, idx - 6);
    const isSunday = getDayOfWeekIndex(iso) === 0;
    return {
      date: iso,
      shortDate: formatDayMonthId(iso),
      fullDate: formatShortDateId(iso),
      kitchen: isSunday ? 0 : kitchen,
      pos: isSunday ? 0 : posSamples[idx],
    };
  });

  const reconciliation = {
    isDemo: true,
    file: null,
    series: reconciliationSeries,
  };

  return {
    today,
    settings,
    stockInList,
    stockOutList,
    opnameList,
    recommendationHistory,
    reconciliation,
  };
}

/**
 * Menghasilkan data grafik Aktual (7 / 14 / 30 hari terakhir) vs Prediksi (horizon 1..7 hari)
 * secara dinamis dari tanggal hari ini (WIB). Minggu = 0 sesuai aturan operasional AGS.
 */
export function buildForecastSeries(
  todayIso,
  horizonDays = 1,
  mode = 'forecast',
  historyDays = 7
) {
  const actualBaseByDow = [0, 212, 218, 224, 231, 248, 195];
  const predictedBaseByDow = [0, 216, 226, 230, 236, 252, 198];
  const fallbackDailyAvg = 221;
  const clampedHistory = Math.max(7, Math.min(30, Number(historyDays) || 7));

  const points = [];
  for (let offset = -(clampedHistory - 1); offset <= 0; offset += 1) {
    const iso = addDaysIso(todayIso, offset);
    const dow = getDayOfWeekIndex(iso);
    const wave = offset === 0 ? 0 : (((offset + 30) * 5) % 11) - 5;
    const val = dow === 0 ? 0 : Math.max(120, actualBaseByDow[dow] + wave);
    points.push({
      isoDate: iso,
      date: formatDayMonthId(iso),
      fullDate: formatShortDateId(iso),
      actual: val,
      predicted: offset === 0 ? val : null,
      isPrediction: false,
    });
  }

  const displayHorizon = Math.max(3, horizonDays);
  const horizonPredictions = [];

  for (let step = 1; step <= displayHorizon; step += 1) {
    const iso = addDaysIso(todayIso, step);
    const dow = getDayOfWeekIndex(iso);
    const isSunday = dow === 0;
    const predVal = isSunday
      ? 0
      : mode === 'fallback_7d'
        ? fallbackDailyAvg
        : predictedBaseByDow[dow];

    if (step <= horizonDays) {
      horizonPredictions.push({ date: iso, predicted_usage: predVal });
    }

    points.push({
      isoDate: iso,
      date: formatDayMonthId(iso),
      fullDate: formatShortDateId(iso),
      actual: null,
      predicted: predVal,
      isPrediction: true,
    });
  }

  const predictedUsageSum = horizonPredictions.reduce((sum, p) => sum + p.predicted_usage, 0);

  return {
    points,
    horizonPredictions,
    predictedUsageSum,
    todayLabel: formatDayMonthId(todayIso),
    lastPredLabel: points[points.length - 1]?.date || formatDayMonthId(addDaysIso(todayIso, 3)),
    targetDateLabel: formatShortDateId(addDaysIso(todayIso, 1)),
    targetRangeLabel:
      horizonDays === 1
        ? formatShortDateId(addDaysIso(todayIso, 1))
        : `${formatDayMonthId(addDaysIso(todayIso, 1))} – ${formatShortDateId(addDaysIso(todayIso, horizonDays))}`,
  };
}

/**
 * Helper faktor musiman kalender akademik UNY per bulan (0 = Jan .. 11 = Des).
 * Semester aktif (Feb–Jun, Sep–Des) lebih ramai; libur semester (Jul–Agu, Jan) lebih landai.
 */
const ACADEMIC_MONTH_FACTOR = [0.84, 0.98, 1.04, 1.02, 1.06, 0.96, 0.78, 0.86, 1.05, 1.08, 1.06, 1.03];

function estimateDailyUsage(isoDate, seedIdx = 0) {
  const dow = getDayOfWeekIndex(isoDate);
  if (dow === 0) return 0; // Minggu tutup
  const baseByDow = [0, 214, 219, 226, 234, 254, 174];
  const monthIdx = Number(isoDate.slice(5, 7)) - 1;
  const seasonal = ACADEMIC_MONTH_FACTOR[monthIdx] ?? 1;
  const wave = ((seedIdx * 7) % 13) - 6;
  return Math.max(110, Math.round(baseByDow[dow] * seasonal + wave));
}

/**
 * Menghasilkan data grafik Dasbor Analisis untuk rentang:
 * '1w' (1 Minggu harian), '1m' (1 Bulan harian), '3m' (3 Bulan mingguan),
 * 'ytd' (Year-to-Date bulanan), dan '1y' (12 Bulan bulanan) lengkap dengan tren pembanding.
 */
export function buildAnalyticsTimeframe(todayIso, rangeKey = '1m') {
  const todayYear = Number(todayIso.slice(0, 4));
  const todayMonth = Number(todayIso.slice(5, 7)) - 1; // 0..11

  // 1) Rentang Harian: 1Mgg (7 hari) & 1Bln (30 hari)
  if (rangeKey === '1w' || rangeKey === '1m') {
    const days = rangeKey === '1w' ? 7 : 30;
    const series = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const iso = addDaysIso(todayIso, -i);
      const dow = getDayOfWeekIndex(iso);
      const isWeekend = dow === 0 || dow === 6;
      const usage = estimateDailyUsage(iso, i);
      series.push({
        key: iso,
        label: formatDayMonthId(iso, days === 30),
        fullLabel: `${getDayNameId(iso)}, ${formatShortDateId(iso)}`,
        subLabel: isWeekend ? 'Akhir Pekan / Libur' : 'Hari Aktif Kuliah',
        dayName: getDayNameId(iso),
        usage,
        period: isWeekend ? 'libur' : 'kuliah',
      });
    }

    // Hitung periode sebelumnya untuk perbandingan persentase tren
    let prevSum = 0;
    let prevOpen = 0;
    for (let i = days * 2 - 1; i >= days; i -= 1) {
      const iso = addDaysIso(todayIso, -i);
      const val = estimateDailyUsage(iso, i + 3);
      if (val > 0) {
        prevSum += val;
        prevOpen += 1;
      }
    }

    const openDays = series.filter((s) => s.usage > 0);
    const avg =
      openDays.length > 0
        ? Math.round(openDays.reduce((acc, s) => acc + s.usage, 0) / openDays.length)
        : 0;
    const prevAvg = prevOpen > 0 ? prevSum / prevOpen : avg;
    const trendPct = prevAvg > 0 ? Number((((avg - prevAvg) / prevAvg) * 100).toFixed(1)) : 0;

    let peakIndex = 0;
    series.forEach((item, idx) => {
      if (item.usage >= series[peakIndex].usage) peakIndex = idx;
    });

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
      rangeLabel: `${formatShortDateId(addDaysIso(todayIso, -(days - 1)))} – ${formatShortDateId(todayIso)}`,
      yAxisUnit: 'potong/hari',
      insightText: `Rata-rata pemakaian hari buka mencapai ${avg} potong/hari dengan puncak pada ${series[peakIndex]?.dayName || '-'} (${series[peakIndex]?.usage || 0} potong). Hari Minggu bernilai 0 potong (outlet libur).`,
    };
  }

  // 2) Rentang 3 Bulan: Agregasi Mingguan (13 minggu terakhir)
  if (rangeKey === '3m') {
    const totalWeeks = 13;
    const series = [];
    for (let w = totalWeeks - 1; w >= 0; w -= 1) {
      const endIso = addDaysIso(todayIso, -w * 7);
      const startIso = addDaysIso(endIso, -6);
      let weekTotal = 0;
      for (let d = 0; d < 7; d += 1) {
        weekTotal += estimateDailyUsage(addDaysIso(startIso, d), w * 7 + d);
      }
      series.push({
        key: `${startIso}_${endIso}`,
        label: formatDayMonthId(startIso),
        fullLabel: `${formatDayMonthId(startIso)} – ${formatShortDateId(endIso)}`,
        subLabel: 'Total pemakaian 1 minggu (6 hari buka)',
        usage: weekTotal,
        period: 'kuliah',
      });
    }

    const avg = Math.round(series.reduce((acc, s) => acc + s.usage, 0) / series.length);
    const firstHalfAvg =
      series.slice(0, 6).reduce((acc, s) => acc + s.usage, 0) / Math.max(1, series.slice(0, 6).length);
    const secondHalfAvg =
      series.slice(-6).reduce((acc, s) => acc + s.usage, 0) / Math.max(1, series.slice(-6).length);
    const trendPct =
      firstHalfAvg > 0 ? Number((((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100).toFixed(1)) : 0;

    let peakIndex = 0;
    series.forEach((item, idx) => {
      if (item.usage >= series[peakIndex].usage) peakIndex = idx;
    });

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
      rangeLabel: `${formatShortDateId(addDaysIso(todayIso, -totalWeeks * 7 + 1))} – ${formatShortDateId(todayIso)}`,
      yAxisUnit: 'potong/minggu',
      insightText: `Dalam 3 bulan terakhir (13 minggu), pemakaian rata-rata berada di ${avg.toLocaleString('id-ID')} potong/minggu dengan puncak pada pekan ${series[peakIndex]?.label || '-'} (${(series[peakIndex]?.usage || 0).toLocaleString('id-ID')} potong).`,
    };
  }

  // 3) Rentang YTD (Jan s.d. bulan ini) & 1Thn (12 bulan terakhir): Agregasi Bulanan
  const months = [];
  if (rangeKey === 'ytd') {
    for (let m = 0; m <= todayMonth; m += 1) {
      months.push({ year: todayYear, monthIdx: m });
    }
  } else {
    for (let offset = 11; offset >= 0; offset -= 1) {
      const dateObj = new Date(todayYear, todayMonth - offset, 1);
      months.push({ year: dateObj.getFullYear(), monthIdx: dateObj.getMonth() });
    }
  }

  const series = months.map(({ year, monthIdx }, idx) => {
    const isCurrentMonth = year === todayYear && monthIdx === todayMonth;
    const daysInMonth = isCurrentMonth
      ? Number(todayIso.slice(8, 10))
      : new Date(year, monthIdx + 1, 0).getDate();
    let monthlyTotal = 0;
    let openDaysCount = 0;
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const val = estimateDailyUsage(iso, idx * 31 + day);
      if (val > 0) {
        monthlyTotal += val;
        openDaysCount += 1;
      }
    }
    const dailyAvg = openDaysCount > 0 ? Math.round(monthlyTotal / openDaysCount) : 0;

    return {
      key: `${year}-${monthIdx + 1}`,
      label: formatMonthYearId(year, monthIdx, false),
      fullLabel: `${formatMonthFullId(monthIdx)} ${year}`,
      subLabel: isCurrentMonth
        ? `Berjalan (${openDaysCount} hari buka • rata-rata ${dailyAvg} ptg/hari)`
        : `${openDaysCount} hari buka • rata-rata ${dailyAvg} ptg/hari`,
      usage: monthlyTotal,
      dailyAvg,
      isPartial: isCurrentMonth,
      period: 'kuliah',
    };
  });

  const fullMonths = series.filter((m) => !m.isPartial);
  const calcPool = fullMonths.length > 0 ? fullMonths : series;
  const avg = Math.round(calcPool.reduce((acc, s) => acc + s.usage, 0) / calcPool.length);

  let peakIndex = 0;
  series.forEach((item, idx) => {
    if (item.usage >= series[peakIndex].usage) peakIndex = idx;
  });

  const recentPool = calcPool.slice(-3);
  const earlierPool = calcPool.slice(0, Math.max(1, calcPool.length - 3));
  const recentAvg = recentPool.reduce((acc, s) => acc + s.usage, 0) / Math.max(1, recentPool.length);
  const earlierAvg =
    earlierPool.reduce((acc, s) => acc + s.usage, 0) / Math.max(1, earlierPool.length);
  const trendPct =
    earlierAvg > 0 ? Number((((recentAvg - earlierAvg) / earlierAvg) * 100).toFixed(1)) : 0;

  const firstMonth = months[0];
  const rangeLabel =
    rangeKey === 'ytd'
      ? `1 Jan ${todayYear} – ${formatShortDateId(todayIso)}`
      : `${formatMonthYearId(firstMonth.year, firstMonth.monthIdx)} – ${formatShortDateId(todayIso)}`;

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
    insightText: `Pemakaian bulanan tertinggi terjadi pada ${series[peakIndex]?.fullLabel || '-'} sebesar ${(series[peakIndex]?.usage || 0).toLocaleString('id-ID')} potong, dengan penurunan musiman saat libur semester (Juli–Agustus).`,
  };
}

/**
 * Menghasilkan seri perbandingan Dapur vs Kasir D'Retail untuk rentang:
 * '1w' (7 hari harian), '1m' (4 minggu terakhir), '3m' (3 bulan terakhir), 'ytd' (Jan s.d. bulan ini).
 */
export function buildReconciliationByTimeframe(todayIso, dailySeries = [], rangeKey = '1w') {
  if (rangeKey === '1w') {
    const mapped = dailySeries.map((row) => ({
      key: row.date,
      shortLabel: row.shortDate,
      fullLabel: row.fullDate,
      kitchen: row.kitchen,
      pos: row.pos,
    }));
    const first = mapped[0]?.fullLabel || '-';
    const last = mapped[mapped.length - 1]?.fullLabel || '-';
    return {
      series: mapped,
      periodWord: 'Hari',
      titleSuffix: '7 Hari Terakhir',
      rangeText: `${first} – ${last}`,
    };
  }

  if (rangeKey === '1m') {
    const weekDiffOffsets = [0, 4, -3, 2];
    const series = [];
    for (let w = 3; w >= 0; w -= 1) {
      const endIso = addDaysIso(todayIso, -w * 7);
      const startIso = addDaysIso(endIso, -6);
      let kitchen = 0;
      for (let d = 0; d < 7; d += 1) {
        kitchen += estimateDailyUsage(addDaysIso(startIso, d), w * 7 + d);
      }
      const diff = weekDiffOffsets[3 - w] ?? 0;
      series.push({
        key: `${startIso}_${endIso}`,
        shortLabel: `Mgg ${4 - w}`,
        fullLabel: `Minggu ${4 - w} (${formatDayMonthId(startIso)} – ${formatDayMonthId(endIso)})`,
        kitchen,
        pos: Math.max(0, kitchen - diff),
      });
    }
    return {
      series,
      periodWord: 'Minggu',
      titleSuffix: '1 Bulan Terakhir (Mingguan)',
      rangeText: `${formatShortDateId(addDaysIso(todayIso, -27))} – ${formatShortDateId(todayIso)}`,
    };
  }

  const todayYear = Number(todayIso.slice(0, 4));
  const todayMonth = Number(todayIso.slice(5, 7)) - 1;
  const monthOffsets = rangeKey === '3m' ? [2, 1, 0] : Array.from({ length: todayMonth + 1 }, (_, i) => todayMonth - i);
  const diffPattern = [0, 6, -4, 0, 8, -5, 0, 3, -6, 0, 5, -2];

  const series = monthOffsets.map((offset, idx) => {
    const dateObj = new Date(todayYear, todayMonth - offset, 1);
    const year = dateObj.getFullYear();
    const monthIdx = dateObj.getMonth();
    const isCurrentMonth = year === todayYear && monthIdx === todayMonth;
    const daysCount = isCurrentMonth
      ? Number(todayIso.slice(8, 10))
      : new Date(year, monthIdx + 1, 0).getDate();

    let kitchen = 0;
    for (let day = 1; day <= daysCount; day += 1) {
      const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      kitchen += estimateDailyUsage(iso, idx * 29 + day);
    }

    const diff = diffPattern[monthIdx % diffPattern.length];
    return {
      key: `${year}-${monthIdx + 1}`,
      shortLabel: formatMonthYearId(year, monthIdx, false),
      fullLabel: `${formatMonthFullId(monthIdx)} ${year}`,
      kitchen,
      pos: Math.max(0, kitchen - diff),
    };
  });

  return {
    series,
    periodWord: 'Bulan',
    titleSuffix: rangeKey === '3m' ? '3 Bulan Terakhir (Bulanan)' : `Sepanjang Tahun ${todayYear} (YTD)`,
    rangeText:
      rangeKey === '3m'
        ? `${series[0]?.fullLabel || '-'} – ${series[series.length - 1]?.fullLabel || '-'}`
        : `Januari – ${formatShortDateId(todayIso)}`,
  };
}
