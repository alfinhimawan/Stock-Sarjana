import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as stockInApi from '@/api/stock-in.api';
import * as stockOutApi from '@/api/stock-out.api';
import * as stockApi from '@/api/stock.api';
import * as opnameApi from '@/api/opname.api';
import * as thresholdApi from '@/api/threshold.api';
import * as recommendationApi from '@/api/recommendation.api';
import * as receiptApi from '@/api/receipt.api';
import * as dretailApi from '@/api/dretail.api';
import {
  extractApiErrorMessage,
  getStoredToken,
  isBackendUnavailableError,
} from '@/api/http.client';
import { useAuth } from '@/context/AuthContext';
import {
  buildForecastSeries,
  buildInitialPreviewState,
  DS_TOTAL_SAFETY_STOCK,
  OFFICIAL_CHICKEN_ITEMS,
} from '@/lib/mock-data';
import {
  formatDayMonthId,
  formatFileSize,
  formatRupiah,
  formatShortDateId,
  formatTimeWib,
  getCurrentTimeWib,
  getTodayWib,
} from '@/lib/format';

const StockStoreContext = createContext(null);

function buildEmptyLiveSettings() {
  const openingByItem = {};
  const thresholdsByItem = {};
  OFFICIAL_CHICKEN_ITEMS.forEach((it) => {
    openingByItem[it.id] = 0;
    thresholdsByItem[it.id] = it.dsMinStock;
  });
  return {
    effectiveDate: null,
    openingByItem,
    minStock: DS_TOTAL_SAFETY_STOCK,
    dsRecommendedMinStock: DS_TOTAL_SAFETY_STOCK,
    thresholdsByItem,
    thresholdSource: 'ds_default',
  };
}

function hasRealJwtToken() {
  const stored = getStoredToken();
  return Boolean(stored && !stored.startsWith('demo-session-'));
}

function roundMetric(value) {
  const num = Number(value) || 0;
  return Number.isInteger(num) ? num : Number(num.toFixed(1));
}

function mapMovementToStockIn(row) {
  const dateStr = String(row.movement_date || '').slice(0, 10);
  const createdAt = row.created_at || `${dateStr}T00:00:00+07:00`;
  return {
    id: `${row.transaction_id}-${row.item_id}`,
    transactionId: row.transaction_id,
    entryDate: dateStr,
    time: formatTimeWib(createdAt),
    source: row.source || 'manual',
    itemId: Number(row.item_id),
    itemName: row.item_name || 'Potongan Ayam',
    quantity: Number(row.quantity) || 0,
    totalPrice: Number(row.total_price) || 0,
    supplierName: row.supplier_name || '',
    note: row.note || (row.source === 'scan_nota' ? 'Scan Nota AI' : 'Input manual'),
    createdAt,
  };
}

function mapMovementToStockOut(row) {
  const dateStr = String(row.movement_date || '').slice(0, 10);
  const createdAt = row.created_at || `${dateStr}T00:00:00+07:00`;
  const shiftNum = Number(row.shift) === 2 ? 2 : 1;
  const shiftLabel = shiftNum === 2 ? 'Shift 2 (Sore)' : 'Shift 1 (Pagi)';
  return {
    id: `${row.transaction_id}-${row.item_id}`,
    transactionId: row.transaction_id,
    usageDate: dateStr,
    time: formatTimeWib(createdAt),
    shift: shiftNum,
    shiftLabel,
    itemId: Number(row.item_id),
    itemName: row.item_name || 'Potongan Ayam',
    quantity: Number(row.quantity) || 0,
    note: row.note || `${shiftLabel} — Dapur`,
    createdAt,
  };
}

function mapOpnameBatchToEntry(batch, detail) {
  const items = Array.isArray(detail?.items) ? detail.items : [];
  const systemStock = items.reduce((sum, row) => sum + (Number(row.system_stock) || 0), 0);
  const physicalStock = items.reduce((sum, row) => sum + (Number(row.physical_stock) || 0), 0);
  const difference = physicalStock - systemStock;
  const hasUnbalanced =
    Number(batch.unbalanced_count || 0) > 0 ||
    items.some((row) => row.status === 'tidak_balance') ||
    difference !== 0;
  const opnameDate = String(detail?.opname_date || batch.opname_date || '').slice(0, 10);
  const createdAt = detail?.created_at || batch.created_at || `${opnameDate}T00:00:00+07:00`;
  const rawNote = detail?.note || batch.note;

  return {
    id: batch.batch_id,
    opnameDate,
    time: formatTimeWib(createdAt),
    itemName: 'Semua Potongan (Total)',
    systemStock,
    physicalStock,
    difference,
    status: hasUnbalanced ? 'tidak_balance' : 'balance',
    note:
      rawNote ||
      (difference === 0
        ? 'Sesuai catatan sistem'
        : difference < 0
          ? `${Math.abs(difference)} potong kurang dari sistem`
          : `${difference} potong lebih dari sistem`),
    createdAt,
  };
}

function mapRecommendationRow(row) {
  return {
    id: row.id,
    asOfDate: String(row.as_of_date || '').slice(0, 10),
    horizonDays: Number(row.horizon_days) || 1,
    source: row.source || 'forecast',
    predictedUsage: roundMetric(row.predicted_usage_sum),
    safetyStock: Number(row.safety_stock) || 0,
    currentStock: Number(row.current_stock) || 0,
    recommendedQty: Number(row.recommended_qty) || 0,
  };
}

function buildOpnameItemsForTotal(itemBalances, targetPhysicalTotal) {
  const systemTotal = itemBalances.reduce((sum, row) => sum + (Number(row.balance) || 0), 0);
  const diff = targetPhysicalTotal - systemTotal;

  if (diff >= 0) {
    return itemBalances.map((row, idx) => ({
      item_id: row.itemId,
      physical_stock: idx === 0 ? (Number(row.balance) || 0) + diff : Number(row.balance) || 0,
    }));
  }

  let remainingDeficit = Math.abs(diff);
  return itemBalances.map((row) => {
    const bal = Math.max(0, Number(row.balance) || 0);
    const deduct = Math.min(bal, remainingDeficit);
    remainingDeficit -= deduct;
    return {
      item_id: row.itemId,
      physical_stock: bal - deduct,
    };
  });
}

function formatTargetRangeFromPredictions(predictions, fallbackLabel) {
  if (!Array.isArray(predictions) || predictions.length === 0) return fallbackLabel;
  const firstDate = predictions[0]?.date;
  const lastDate = predictions[predictions.length - 1]?.date;
  if (!firstDate) return fallbackLabel;
  if (predictions.length === 1 || firstDate === lastDate) {
    return formatShortDateId(firstDate);
  }
  return `${formatDayMonthId(firstDate)} – ${formatShortDateId(lastDate)}`;
}

export function StockStoreProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const initialSeed = useMemo(() => buildInitialPreviewState(), []);
  const startsLive = useMemo(() => hasRealJwtToken(), []);

  const [today] = useState(() => getTodayWib());
  const [dataMode, setDataMode] = useState(startsLive ? 'live' : 'preview'); // 'live' | 'preview'
  const [items, setItems] = useState(OFFICIAL_CHICKEN_ITEMS);
  const [settings, setSettings] = useState(() =>
    startsLive ? buildEmptyLiveSettings() : initialSeed.settings
  );
  const [stockInList, setStockInList] = useState(() =>
    startsLive ? [] : initialSeed.stockInList
  );
  const [stockOutList, setStockOutList] = useState(() =>
    startsLive ? [] : initialSeed.stockOutList
  );
  const [opnameList, setOpnameList] = useState(() =>
    startsLive ? [] : initialSeed.opnameList
  );
  const [recommendationHistory, setRecommendationHistory] = useState(() =>
    startsLive ? [] : initialSeed.recommendationHistory
  );
  const [reconciliation, setReconciliation] = useState(initialSeed.reconciliation);
  const [horizonDays, setHorizonDays] = useState(1);
  const [forecastMode, setForecastMode] = useState('forecast'); // 'forecast' | 'fallback_7d'
  const [liveRecommendation, setLiveRecommendation] = useState(null);
  const [serverBalance, setServerBalance] = useState(null);
  const [rawUsageHistory, setRawUsageHistory] = useState([]);
  const [isHydrating, setIsHydrating] = useState(startsLive);
  const [hydrationError, setHydrationError] = useState(null);
  const [hydrationTick, setHydrationTick] = useState(0);

  const retryHydration = useCallback(() => {
    setHydrationTick((n) => n + 1);
  }, []);

  const syncLiveBalance = useCallback(async () => {
    try {
      const latestBalance = await stockApi.getStockBalance();
      setServerBalance(latestBalance);
      return latestBalance;
    } catch {
      return null;
    }
  }, []);

  // Hidrasi data live 2 tahap dari core-api saat pengguna login menggunakan JWT asli
  // Tahap 1 (cepat, murni DB): items, balance, opening, thresholds, movements
  // Tahap 2 (non-blocking di belakang): opname, usage-history, riwayat & rekomendasi AI
  useEffect(() => {
    let active = true;
    const stored = getStoredToken();
    if (!isAuthenticated || !stored || stored.startsWith('demo-session-')) {
      setDataMode('preview');
      setItems(OFFICIAL_CHICKEN_ITEMS);
      setSettings(initialSeed.settings);
      setStockInList(initialSeed.stockInList);
      setStockOutList(initialSeed.stockOutList);
      setOpnameList(initialSeed.opnameList);
      setRecommendationHistory(initialSeed.recommendationHistory);
      setLiveRecommendation(null);
      setServerBalance(null);
      setRawUsageHistory([]);
      setHydrationError(null);
      setIsHydrating(false);
      return undefined;
    }

    async function fetchCoreStockWithRetry() {
      const loadCore = () =>
        Promise.all([
          stockApi.getItems(),
          stockApi.getStockBalance(),
          stockApi.getStockOpening(),
          thresholdApi.getThresholds(),
          stockApi.getStockMovements({ limit: 100 }),
        ]);

      try {
        return await loadCore();
      } catch (firstErr) {
        if (firstErr?.response?.status === 401) throw firstErr;
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        return loadCore();
      }
    }

    async function hydrateLiveApi() {
      setDataMode('live');
      setHydrationError(null);
      setIsHydrating(true);

      let totalThresholdMin = DS_TOTAL_SAFETY_STOCK;

      try {
        // Tahap 1: Data stok inti dari Neon PostgreSQL (cepat, tidak menunggu AI Service)
        const [apiItems, balanceData, openingRows, thresholdsData, movementsRes] =
          await fetchCoreStockWithRetry();

        if (!active) return;

        setServerBalance(balanceData || null);

        // 1) Master items + ambang DS per potongan
        const itemThresholds = Array.isArray(thresholdsData?.items) ? thresholdsData.items : [];
        const itemThresholdMap = new Map(
          itemThresholds.map((row) => [Number(row.item_id), row])
        );

        const resolvedItems =
          Array.isArray(apiItems) && apiItems.length > 0
            ? apiItems.map((it) => {
                const ref = OFFICIAL_CHICKEN_ITEMS.find((o) => o.id === Number(it.id));
                const th = itemThresholdMap.get(Number(it.id));
                return {
                  id: Number(it.id),
                  code: it.code,
                  name: it.name,
                  unit: it.unit || 'potong',
                  dsMinStock: Number(th?.ds_default_value ?? ref?.dsMinStock ?? 15),
                };
              })
            : OFFICIAL_CHICKEN_ITEMS;
        setItems(resolvedItems);

        // 2) Stok awal (GET /stock/opening) & Ambang minimum (GET /thresholds)
        const nextOpeningByItem = {};
        let resolvedEffectiveDate = null;
        if (Array.isArray(openingRows)) {
          openingRows.forEach((row) => {
            nextOpeningByItem[Number(row.item_id)] = Number(row.quantity) || 0;
            if (!resolvedEffectiveDate && row.effective_date) {
              resolvedEffectiveDate = String(row.effective_date).slice(0, 10);
            }
          });
        }
        resolvedItems.forEach((it) => {
          if (nextOpeningByItem[it.id] === undefined) {
            nextOpeningByItem[it.id] = 0;
          }
        });

        const nextThresholdsByItem = {};
        resolvedItems.forEach((it) => {
          const th = itemThresholdMap.get(it.id);
          nextThresholdsByItem[it.id] = Number(th?.min_stock ?? it.dsMinStock ?? 15);
        });

        const totalThreshold = thresholdsData?.total;
        totalThresholdMin = Number(totalThreshold?.min_stock ?? DS_TOTAL_SAFETY_STOCK);
        setSettings({
          effectiveDate: resolvedEffectiveDate,
          openingByItem: nextOpeningByItem,
          minStock: totalThresholdMin,
          dsRecommendedMinStock: Number(
            totalThreshold?.ds_default_value ?? DS_TOTAL_SAFETY_STOCK
          ),
          thresholdsByItem: nextThresholdsByItem,
          thresholdSource: totalThreshold?.source || 'ds_default',
        });

        // 3) Mutasi stok masuk & keluar (GET /stock/movements)
        const movementRows = Array.isArray(movementsRes?.data) ? movementsRes.data : [];
        setStockInList(
          movementRows.filter((row) => row.movement_type === 'in').map(mapMovementToStockIn)
        );
        setStockOutList(
          movementRows.filter((row) => row.movement_type === 'out').map(mapMovementToStockOut)
        );

        // Buka UI segera setelah data stok inti siap!
        setIsHydrating(false);
      } catch (err) {
        if (active) {
          setHydrationError(
            extractApiErrorMessage(
              err,
              'Gagal terhubung ke server core-api. Periksa koneksi internet lalu coba lagi.'
            )
          );
          setIsHydrating(false);
        }
        return;
      }

      // Tahap 2 (non-blocking): opname, usage-history, riwayat & rekomendasi AI
      const [opnameRes, recListRes, usageHistoryRes, latestRec] = await Promise.all([
        opnameApi.listOpname({ limit: 20 }).catch(() => ({ data: [] })),
        recommendationApi.listRecommendations({ limit: 20 }).catch(() => ({ data: [] })),
        stockApi.getUsageHistory(400).catch(() => null),
        recommendationApi.getPurchaseRecommendation(1).catch(() => null),
      ]);

      if (!active) return;

      const opnameBatches = Array.isArray(opnameRes?.data) ? opnameRes.data : [];
      const opnameDetails =
        opnameBatches.length > 0
          ? await Promise.all(
              opnameBatches.map((batch) =>
                opnameApi.getOpnameByBatchId(batch.batch_id).catch(() => null)
              )
            )
          : [];

      if (!active) return;

      setOpnameList(
        opnameBatches.map((batch, idx) => mapOpnameBatchToEntry(batch, opnameDetails[idx]))
      );
      setRawUsageHistory(
        Array.isArray(usageHistoryRes?.items) ? usageHistoryRes.items : []
      );

      const recHistoryRows = Array.isArray(recListRes?.data)
        ? recListRes.data.map(mapRecommendationRow)
        : [];

      if (latestRec) {
        setLiveRecommendation(latestRec);
        setForecastMode(latestRec.source || 'forecast');
        setHorizonDays(Number(latestRec.horizon_days) || 1);

        const latestMapped = mapRecommendationRow({
          id: latestRec.id || `rec-${Date.now()}`,
          as_of_date: latestRec.as_of_date || today,
          horizon_days: latestRec.horizon_days || 1,
          source: latestRec.source || 'forecast',
          predicted_usage_sum: latestRec.formula?.predicted_usage_sum ?? 0,
          safety_stock: latestRec.formula?.safety_stock ?? totalThresholdMin,
          current_stock: latestRec.formula?.current_stock ?? 0,
          recommended_qty: latestRec.recommended_qty ?? 0,
        });
        setRecommendationHistory([
          latestMapped,
          ...recHistoryRows.filter((row) => row.id !== latestMapped.id),
        ]);
      } else {
        setLiveRecommendation(null);
        setRecommendationHistory(recHistoryRows);
      }
    }

    hydrateLiveApi();
    return () => {
      active = false;
    };
  }, [isAuthenticated, token, initialSeed, today, hydrationTick]);

  // Hitung sisa stok per potongan & total secara akurat (kumulatif sejak effectiveDate)
  // Saat mode live, saldo otoritatif dari GET /stock/balance dipakai agar tetap akurat walau mutasi > 100 baris
  const stockSummary = useMemo(() => {
    const effective = settings.effectiveDate;
    const serverItemMap =
      dataMode === 'live' && Array.isArray(serverBalance?.items)
        ? new Map(serverBalance.items.map((row) => [Number(row.item_id), row]))
        : null;

    const itemBalances = items.map((item) => {
      const openingQty = Number(settings.openingByItem[item.id] ?? 0);
      const inQty = stockInList
        .filter((tx) => tx.itemId === item.id && (!effective || tx.entryDate >= effective))
        .reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);
      const outQty = stockOutList
        .filter((tx) => tx.itemId === item.id && (!effective || tx.usageDate >= effective))
        .reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);

      const serverRow = serverItemMap ? serverItemMap.get(item.id) : null;
      const balance = serverRow ? Number(serverRow.balance) : openingQty + inQty - outQty;
      const minStock = serverRow
        ? Number(serverRow.min_stock)
        : Number(settings.thresholdsByItem[item.id] ?? item.dsMinStock ?? 15);
      const isBelowMinItem = serverRow ? Boolean(serverRow.is_below_min) : balance < minStock;

      return {
        itemId: item.id,
        code: item.code,
        name: item.name,
        unit: item.unit,
        openingQty,
        inQty,
        outQty,
        balance,
        minStock,
        isBelowMin: isBelowMinItem,
      };
    });

    const openingStock = itemBalances.reduce((sum, row) => sum + row.openingQty, 0);
    const cumulativeIn = itemBalances.reduce((sum, row) => sum + row.inQty, 0);
    const cumulativeOut = itemBalances.reduce((sum, row) => sum + row.outQty, 0);
    const currentStock =
      dataMode === 'live' && serverBalance?.total
        ? Number(serverBalance.total.balance)
        : openingStock + cumulativeIn - cumulativeOut;
    const isBelowMin =
      dataMode === 'live' && serverBalance?.total
        ? Boolean(serverBalance.total.is_below_min)
        : currentStock < settings.minStock;
    const lowStockItems = itemBalances.filter((row) => row.isBelowMin);

    // Khusus KPI "Hari Ini" (strict date === today)
    const todayIns = stockInList.filter((tx) => tx.entryDate === today);
    const todayOuts = stockOutList.filter((tx) => tx.usageDate === today);

    const todayIn = todayIns.reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);
    const todayPurchaseValue = todayIns.reduce((sum, tx) => sum + Number(tx.totalPrice || 0), 0);
    const todayOut = todayOuts.reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);
    const todayShift1Out = todayOuts
      .filter((tx) => tx.shift === 1)
      .reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);
    const todayShift2Out = todayOuts
      .filter((tx) => tx.shift === 2)
      .reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);

    return {
      itemBalances,
      lowStockItems,
      openingStock,
      minStock: settings.minStock,
      dsRecommendedMinStock: settings.dsRecommendedMinStock,
      cumulativeIn,
      cumulativeOut,
      todayIn,
      todayOut,
      todayPurchaseValue,
      todayShift1Out,
      todayShift2Out,
      currentStock,
      isBelowMin,
    };
  }, [dataMode, serverBalance, items, settings, stockInList, stockOutList, today]);

  // Gabungan riwayat mutasi (masuk + keluar) urut waktu input DESC dengan sisa berjalan akurat
  const movements = useMemo(() => {
    const combined = [
      ...stockInList.map((entry) => ({
        id: entry.id,
        type: 'in',
        date: entry.entryDate,
        time: entry.time,
        itemId: entry.itemId,
        itemName: entry.itemName,
        quantity: entry.quantity,
        description:
          entry.source === 'scan_nota'
            ? `${entry.itemName} • Scan Nota (${formatRupiah(entry.totalPrice)})`
            : `${entry.itemName} • Manual (${formatRupiah(entry.totalPrice)})`,
        createdAt: entry.createdAt,
      })),
      ...stockOutList.map((entry) => ({
        id: entry.id,
        type: 'out',
        date: entry.usageDate,
        time: entry.time,
        itemId: entry.itemId,
        itemName: entry.itemName,
        quantity: entry.quantity,
        description: `${entry.itemName} • ${entry.shiftLabel}`,
        createdAt: entry.createdAt,
      })),
    ];

    const asc = [...combined].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    let runningTotal = stockSummary.openingStock;
    const withBalance = asc.map((item) => {
      if (!settings.effectiveDate || item.date >= settings.effectiveDate) {
        runningTotal =
          item.type === 'in' ? runningTotal + item.quantity : runningTotal - item.quantity;
        return { ...item, remainingAfter: runningTotal };
      }
      return { ...item, remainingAfter: null };
    });

    return withBalance.reverse();
  }, [stockInList, stockOutList, stockSummary.openingStock, settings.effectiveDate]);

  // Rumus resmi rekomendasi beli (W11): MAX(0, CEIL(SUM(prediksi) + safety_stock_total - sisa_stok_total))
  const recommendation = useMemo(() => {
    const seriesInfo = buildForecastSeries(today, horizonDays, forecastMode);

    if (
      dataMode === 'live' &&
      liveRecommendation &&
      Number(liveRecommendation.horizon_days) === Number(horizonDays)
    ) {
      const predictedUsage = roundMetric(liveRecommendation.formula?.predicted_usage_sum ?? 0);
      const safetyStock = stockSummary.minStock;
      const currentStock = stockSummary.currentStock;
      const formulaMatchesServer =
        Number(liveRecommendation.formula?.safety_stock) === safetyStock &&
        Number(liveRecommendation.formula?.current_stock) === currentStock;
      const recommendedQty = formulaMatchesServer
        ? Number(liveRecommendation.recommended_qty ?? 0)
        : Math.max(0, Math.ceil(predictedUsage + safetyStock - currentStock));
      const predictions = Array.isArray(liveRecommendation.predictions)
        ? liveRecommendation.predictions
        : [];
      const lastPredDate = predictions[predictions.length - 1]?.date;

      return {
        source: liveRecommendation.source || forecastMode,
        horizonDays,
        targetDateLabel: formatTargetRangeFromPredictions(predictions, seriesInfo.targetRangeLabel),
        todayLabel: seriesInfo.todayLabel,
        lastPredLabel: lastPredDate ? formatDayMonthId(lastPredDate) : seriesInfo.lastPredLabel,
        predictedUsage,
        safetyStock,
        currentStock,
        recommendedQty,
        warning: liveRecommendation.warning || null,
        predictions,
        chartData: seriesInfo.points,
      };
    }

    const predictedUsage = seriesInfo.predictedUsageSum;
    const recommendedQty = Math.max(
      0,
      Math.ceil(predictedUsage + stockSummary.minStock - stockSummary.currentStock)
    );

    return {
      source: forecastMode,
      horizonDays,
      targetDateLabel: seriesInfo.targetRangeLabel,
      todayLabel: seriesInfo.todayLabel,
      lastPredLabel: seriesInfo.lastPredLabel,
      predictedUsage,
      safetyStock: stockSummary.minStock,
      currentStock: stockSummary.currentStock,
      recommendedQty,
      warning:
        forecastMode === 'fallback_7d'
          ? 'Layanan prediksi sedang tidak tersedia. Ditampilkan perkiraan cadangan rata-rata 7 hari buka terakhir.'
          : null,
      predictions: null,
      chartData: seriesInfo.points,
    };
  }, [
    dataMode,
    liveRecommendation,
    today,
    horizonDays,
    forecastMode,
    stockSummary.currentStock,
    stockSummary.minStock,
  ]);

  // Hitung ulang rekomendasi & simpan ke riwayat
  const refreshRecommendation = useCallback(
    async (requestedHorizon = horizonDays) => {
      const clampedHorizon = Math.max(1, Math.min(7, Number(requestedHorizon) || 1));
      setHorizonDays(clampedHorizon);

      let nextMode = 'forecast';
      let predictedUsage = null;
      let recommendedQty = null;
      let safetyStockVal = stockSummary.minStock;
      let currentStockVal = stockSummary.currentStock;
      let recordId = `rec-${Date.now()}`;
      let asOfDate = today;

      try {
        const res = await recommendationApi.getPurchaseRecommendation(clampedHorizon);
        nextMode = res.source || 'forecast';
        predictedUsage = roundMetric(res.formula?.predicted_usage_sum ?? 0);
        recommendedQty = Number(res.recommended_qty ?? 0);
        safetyStockVal = Number(res.formula?.safety_stock ?? stockSummary.minStock);
        currentStockVal = Number(res.formula?.current_stock ?? stockSummary.currentStock);
        recordId = res.id || recordId;
        asOfDate = String(res.as_of_date || today).slice(0, 10);
        setLiveRecommendation(res);
      } catch (err) {
        if (!isBackendUnavailableError(err)) {
          nextMode = 'fallback_7d';
        }
        setLiveRecommendation(null);
        const seriesInfo = buildForecastSeries(today, clampedHorizon, nextMode);
        predictedUsage = seriesInfo.predictedUsageSum;
        recommendedQty = Math.max(
          0,
          Math.ceil(predictedUsage + stockSummary.minStock - stockSummary.currentStock)
        );
      }

      setForecastMode(nextMode);
      setRecommendationHistory((prev) => [
        {
          id: recordId,
          asOfDate,
          horizonDays: clampedHorizon,
          source: nextMode,
          predictedUsage,
          safetyStock: safetyStockVal,
          currentStock: currentStockVal,
          recommendedQty,
        },
        ...prev.filter((row) => row.id !== recordId).slice(0, 19),
      ]);

      return { source: nextMode, recommendedQty };
    },
    [horizonDays, today, stockSummary.minStock, stockSummary.currentStock]
  );

  // Catat Stok Masuk (mendukung 1 potongan maupun multi-potongan dalam 1 transaksi)
  const addStockIn = useCallback(
    async ({
      entryDate,
      itemId,
      itemName,
      quantity,
      totalPrice,
      items: lineItems,
      supplierName,
      note,
      source,
      aiLogId,
    }) => {
      const rawLines =
        Array.isArray(lineItems) && lineItems.length > 0
          ? lineItems
          : [{ itemId, itemName, quantity, totalPrice }];

      const normalizedLines = rawLines.map((line) => {
        const resolvedItem =
          items.find((i) => i.id === Number(line.itemId)) ||
          items.find((i) => i.name === line.itemName) ||
          items[0];
        return {
          item: resolvedItem,
          quantity: Number(line.quantity),
          totalPrice: Math.max(0, Math.round(Number(line.totalPrice) || 0)),
        };
      });

      let createdRes = null;
      if (dataMode === 'live') {
        try {
          createdRes = await stockInApi.createStockIn({
            entry_date: entryDate,
            supplier_name: supplierName || undefined,
            source: source || 'manual',
            ai_log_id: source === 'scan_nota' ? aiLogId || null : null,
            note: note || undefined,
            items: normalizedLines.map((line) => ({
              item_id: line.item.id,
              quantity: line.quantity,
              total_price: line.totalPrice,
            })),
          });
        } catch (err) {
          throw new Error(extractApiErrorMessage(err, 'Gagal menyimpan stok masuk ke server.'));
        }
      }

      const nowTime = createdRes?.created_at
        ? formatTimeWib(createdRes.created_at)
        : getCurrentTimeWib();
      const baseCreatedAt =
        createdRes?.created_at || `${entryDate}T${nowTime.replace('.', ':')}:00+07:00`;

      const newRecords = normalizedLines.map((line, idx) => ({
        id: createdRes?.id
          ? `${createdRes.id}-${line.item.id}`
          : `si-${Date.now()}-${idx}-${line.item.id}`,
        transactionId: createdRes?.id || null,
        entryDate,
        time: nowTime,
        source: source || 'manual',
        itemId: line.item.id,
        itemName: line.item.name,
        quantity: line.quantity,
        totalPrice: line.totalPrice,
        supplierName: supplierName || '',
        note: note || (source === 'scan_nota' ? 'Scan Nota AI' : 'Input manual'),
        createdAt: baseCreatedAt,
      }));

      setStockInList((prev) => [...newRecords, ...prev]);
      if (dataMode === 'live') {
        await syncLiveBalance();
      }
      return newRecords.length === 1 ? newRecords[0] : newRecords;
    },
    [dataMode, items, syncLiveBalance]
  );

  // Scan Nota Pembelian (Vision AI melalui core-api -> ai-service)
  const scanReceiptFile = useCallback(
    async (file) => {
      try {
        const response = await receiptApi.scanReceipt(file);
        const rawDraftItems = Array.isArray(response?.draft?.items) ? response.draft.items : [];
        const mappedItems = rawDraftItems.map((raw) => {
          const candidateName = String(raw?.item_name || raw?.name || '').toLowerCase();
          const matched =
            items.find((i) => i.id === Number(raw?.item_id)) ||
            items.find((i) => candidateName && i.name.toLowerCase() === candidateName) ||
            items[0];
          return {
            itemId: matched.id,
            itemName: matched.name,
            quantity: raw?.quantity ?? '',
            totalPrice: Math.max(0, Math.round(Number(raw?.total_price) || 0)),
          };
        });
        const firstMapped = mappedItems[0] || {
          itemId: items[0].id,
          itemName: items[0].name,
          quantity: '',
          totalPrice: 0,
        };
        return {
          aiLogId: response.ai_log_id,
          modelName: response.model_name || null,
          fileName: file.name,
          receiptDate: response?.draft?.receipt_date || today,
          itemId: firstMapped.itemId,
          itemName: firstMapped.itemName,
          quantity: firstMapped.quantity,
          totalPrice: firstMapped.totalPrice,
          items: mappedItems,
          supplierName: response?.draft?.supplier_name || '',
          ignoredCount: response?.draft?.ignored_items?.length || 0,
          warnings: Array.isArray(response?.warnings) ? response.warnings : [],
        };
      } catch (err) {
        if (dataMode === 'live' || !isBackendUnavailableError(err)) {
          throw new Error(
            extractApiErrorMessage(
              err,
              'Foto nota tidak terbaca. Silakan isi formulir stok masuk secara manual.'
            )
          );
        }

        // Simulasi ekstraksi draf nota saat mode pratinjau lokal
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        return {
          aiLogId: null,
          modelName: 'preview',
          fileName: file.name,
          receiptDate: today,
          itemId: items[0].id,
          itemName: items[0].name,
          quantity: 40,
          totalPrice: 600000,
          items: [
            {
              itemId: items[0].id,
              itemName: items[0].name,
              quantity: 40,
              totalPrice: 600000,
            },
          ],
          supplierName: 'Pemasok Ayam Segar',
          ignoredCount: 1,
          warnings: [],
        };
      }
    },
    [dataMode, items, today]
  );

  // Catat Stok Keluar (validasi ketat terhadap sisa stok potongan terkait)
  const addStockOut = useCallback(
    async ({ usageDate, shift, shiftLabel, itemId, quantity, note }) => {
      const numericQty = Number(quantity);
      const targetBalance =
        stockSummary.itemBalances.find((row) => row.itemId === Number(itemId)) ||
        stockSummary.itemBalances[0];

      if (!targetBalance) {
        throw new Error('Potongan ayam tidak ditemukan.');
      }

      if (numericQty > targetBalance.balance) {
        throw new Error(
          `Jumlah keluar melebihi sisa stok ${targetBalance.name} (${targetBalance.balance} potong).`
        );
      }

      let createdRes = null;
      if (dataMode === 'live') {
        try {
          createdRes = await stockOutApi.createStockOut({
            usage_date: usageDate,
            shift: shift === 2 ? 2 : 1,
            note: note || undefined,
            items: [{ item_id: targetBalance.itemId, quantity: numericQty }],
          });
        } catch (err) {
          throw new Error(extractApiErrorMessage(err, 'Gagal menyimpan stok keluar ke server.'));
        }
      }

      const nowTime = createdRes?.created_at
        ? formatTimeWib(createdRes.created_at)
        : getCurrentTimeWib();
      const remainingAfter = targetBalance.balance - numericQty;
      const newRecord = {
        id: createdRes?.id ? `${createdRes.id}-${targetBalance.itemId}` : `so-${Date.now()}`,
        transactionId: createdRes?.id || null,
        usageDate,
        time: nowTime,
        shift: shift === 2 ? 2 : 1,
        shiftLabel,
        itemId: targetBalance.itemId,
        itemName: targetBalance.name,
        quantity: numericQty,
        remainingAfter,
        note: note?.trim() || `${shiftLabel} — Dapur`,
        createdAt: createdRes?.created_at || `${usageDate}T${nowTime.replace('.', ':')}:00+07:00`,
      };

      setStockOutList((prev) => [newRecord, ...prev]);
      if (dataMode === 'live') {
        await syncLiveBalance();
      }
      return newRecord;
    },
    [dataMode, stockSummary.itemBalances, syncLiveBalance]
  );

  // Simpan Stock Opname (snapshot tanpa mengubah stok sistem)
  const addOpname = useCallback(
    async ({ opnameDate, physicalStock, note }) => {
      const numericPhysical = Number(physicalStock);
      const systemStock = stockSummary.currentStock;
      const difference = numericPhysical - systemStock;
      const status = difference === 0 ? 'balance' : 'tidak_balance';

      let createdRes = null;
      if (dataMode === 'live') {
        try {
          createdRes = await opnameApi.createOpname({
            opname_date: opnameDate,
            note: note || undefined,
            items: buildOpnameItemsForTotal(stockSummary.itemBalances, numericPhysical),
          });
        } catch (err) {
          throw new Error(
            extractApiErrorMessage(err, 'Gagal menyimpan hasil stock opname ke server.')
          );
        }
      }

      const firstSaved = Array.isArray(createdRes?.items) ? createdRes.items[0] : null;
      const nowTime = firstSaved?.created_at
        ? formatTimeWib(firstSaved.created_at)
        : getCurrentTimeWib();
      const newRecord = {
        id: createdRes?.batch_id || `op-${Date.now()}`,
        opnameDate,
        time: nowTime,
        itemName: 'Semua Potongan (Total)',
        systemStock,
        physicalStock: numericPhysical,
        difference,
        status,
        note:
          note?.trim() ||
          (difference === 0
            ? 'Sesuai catatan sistem'
            : difference < 0
              ? `${Math.abs(difference)} potong kurang dari sistem`
              : `${difference} potong lebih dari sistem`),
        createdAt: firstSaved?.created_at || `${opnameDate}T${nowTime.replace('.', ':')}:00+07:00`,
      };

      setOpnameList((prev) => [newRecord, ...prev]);
      return newRecord;
    },
    [dataMode, stockSummary.currentStock, stockSummary.itemBalances]
  );

  // Simpan Pengaturan Stok Awal (perubahan selisih total atau per potongan) & Batas Stok Minimum
  const updateStockSettings = useCallback(
    async ({ openingStock, minStock }) => {
      const parsedOpening = Number(openingStock);
      const parsedMin = Number(minStock);

      // Distribusikan target stok awal secara proporsional ke 6 potongan agar jumlah total tepat sama
      const currentOpeningTotal = stockSummary.openingStock;
      const nextOpeningByItem = { ...settings.openingByItem };
      const delta = parsedOpening - currentOpeningTotal;

      if (delta !== 0) {
        const baseShare = Math.trunc(delta / items.length);
        let remainder = delta - baseShare * items.length;
        items.forEach((it) => {
          const extra = remainder > 0 ? 1 : remainder < 0 ? -1 : 0;
          if (remainder > 0) remainder -= 1;
          else if (remainder < 0) remainder += 1;
          nextOpeningByItem[it.id] = Math.max(
            0,
            Number(nextOpeningByItem[it.id] ?? 0) + baseShare + extra
          );
        });

        // Koreksi bila clamp >= 0 menggeser total
        const adjustedTotal = Object.values(nextOpeningByItem).reduce((s, v) => s + v, 0);
        const diff = parsedOpening - adjustedTotal;
        if (diff !== 0 && items[0]) {
          nextOpeningByItem[items[0].id] = Math.max(0, nextOpeningByItem[items[0].id] + diff);
        }
      }

      const targetEffectiveDate = settings.effectiveDate || today;

      if (dataMode === 'live') {
        try {
          await Promise.all([
            stockApi.upsertStockOpening({
              effective_date: targetEffectiveDate,
              items: items.map((it) => ({
                item_id: it.id,
                quantity: Number(nextOpeningByItem[it.id] ?? 0),
              })),
            }),
            thresholdApi.updateThreshold('total', parsedMin),
          ]);
        } catch (err) {
          throw new Error(
            extractApiErrorMessage(err, 'Gagal memperbarui pengaturan stok ke server.')
          );
        }
      }

      setSettings((prev) => ({
        ...prev,
        effectiveDate: targetEffectiveDate,
        openingByItem: nextOpeningByItem,
        minStock: parsedMin,
        thresholdSource: parsedMin === prev.dsRecommendedMinStock ? 'ds_default' : 'manual',
      }));

      if (dataMode === 'live') {
        await syncLiveBalance();
      }
    },
    [
      dataMode,
      items,
      settings.effectiveDate,
      settings.openingByItem,
      stockSummary.openingStock,
      syncLiveBalance,
      today,
    ]
  );

  const resetStockSettings = useCallback(async () => {
    let resetResult = null;
    if (dataMode === 'live') {
      try {
        resetResult = await thresholdApi.resetThreshold('total');
      } catch (err) {
        throw new Error(
          extractApiErrorMessage(err, 'Gagal mereset batas stok minimum ke server.')
        );
      }
    }

    setSettings((prev) => ({
      ...prev,
      openingByItem:
        dataMode === 'live' ? prev.openingByItem : initialSeed.settings.openingByItem,
      minStock: Number(resetResult?.min_stock ?? prev.dsRecommendedMinStock ?? DS_TOTAL_SAFETY_STOCK),
      thresholdSource: resetResult?.source || 'ds_default',
    }));

    if (dataMode === 'live') {
      await syncLiveBalance();
    }
  }, [dataMode, initialSeed.settings.openingByItem, syncLiveBalance]);

  // Unggah & Proses File D'Retail (T2) — dukung pembacaan CSV lokal saat pratinjau
  const processDretailComparison = useCallback(
    async (file) => {
      if (!file) {
        throw new Error("Pilih file ekspor Sales by Item D'Retail terlebih dahulu.");
      }

      try {
        await dretailApi.uploadDretailFile(file);
      } catch (err) {
        if (!isBackendUnavailableError(err)) {
          throw new Error(extractApiErrorMessage(err, "Gagal memproses file D'Retail."));
        }
      }

      let parsedSeries = null;
      if (/\.csv$/i.test(file.name)) {
        try {
          const text = await file.text();
          const lines = text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
          if (lines.length > 1) {
            const byDate = new Map();
            for (let i = 1; i < lines.length; i += 1) {
              const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
              const dateCandidate = cols[0];
              const qtyCandidate = Number(cols[cols.length - 1]);
              if (/^\d{4}-\d{2}-\d{2}$/.test(dateCandidate) && !Number.isNaN(qtyCandidate)) {
                byDate.set(dateCandidate, (byDate.get(dateCandidate) || 0) + qtyCandidate);
              }
            }
            if (byDate.size > 0) {
              parsedSeries = Array.from(byDate.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .slice(-7)
                .map(([iso, posQty]) => {
                  const kitchenQty = stockOutList
                    .filter((tx) => tx.usageDate === iso)
                    .reduce((sum, tx) => sum + Number(tx.quantity || 0), 0);
                  return {
                    date: iso,
                    shortDate: formatDayMonthId(iso),
                    fullDate: formatShortDateId(iso),
                    kitchen: kitchenQty || posQty,
                    pos: posQty,
                  };
                });
            }
          }
        } catch {
          // Gunakan seri pembanding eksisting bila format kolom CSV khusus
        }
      }

      await new Promise((resolve) => window.setTimeout(resolve, 400));

      const ext = file.name.split('.').pop()?.toUpperCase() || 'XLSX';
      setReconciliation((prev) => ({
        isDemo: false,
        file: {
          name: file.name,
          sizeLabel: formatFileSize(file.size),
          typeLabel: ext === 'CSV' ? 'CSV' : 'XLSX',
        },
        series: parsedSeries || prev.series,
      }));
      return true;
    },
    [stockOutList]
  );

  // Gabungkan riwayat pemakaian dari DB dengan transaksi stok keluar terbaru di sesi aktif
  const usageHistory = useMemo(() => {
    if (dataMode !== 'live') return [];
    const byDate = new Map(rawUsageHistory.map((row) => [row.date, { ...row }]));

    const appOutByDate = new Map();
    stockOutList.forEach((tx) => {
      if (!tx.usageDate) return;
      appOutByDate.set(
        tx.usageDate,
        (appOutByDate.get(tx.usageDate) || 0) + (Number(tx.quantity) || 0)
      );
    });

    appOutByDate.forEach((totalQty, dateStr) => {
      const existing = byDate.get(dateStr);
      if (existing) {
        byDate.set(dateStr, { ...existing, usage: totalQty, source: 'app' });
      } else {
        byDate.set(dateStr, {
          date: dateStr,
          usage: totalQty,
          source: 'app',
          academic_period: null,
          is_academic_active: false,
          is_weekend: false,
          is_holiday: false,
          is_semester_break: false,
        });
      }
    });

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [dataMode, rawUsageHistory, stockOutList]);

  const value = {
    today,
    dataMode,
    isHydrating,
    hydrationError,
    retryHydration,
    items,
    usageHistory,
    settings,
    ...stockSummary,
    stockInList,
    stockOutList,
    opnameList,
    movements,
    recommendation,
    recommendationHistory,
    reconciliation,
    horizonDays,
    setHorizonDays,
    forecastMode,
    setForecastMode,
    refreshRecommendation,
    addStockIn,
    scanReceiptFile,
    addStockOut,
    addOpname,
    updateStockSettings,
    resetStockSettings,
    processDretailComparison,
  };

  return <StockStoreContext.Provider value={value}>{children}</StockStoreContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStockStore() {
  const ctx = useContext(StockStoreContext);
  if (!ctx) {
    throw new Error('useStockStore harus digunakan di dalam StockStoreProvider.');
  }
  return ctx;
}
