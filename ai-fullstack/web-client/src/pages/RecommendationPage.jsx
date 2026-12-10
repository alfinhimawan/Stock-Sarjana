import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Loader2,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { TimeframeTabs } from '@/components/ui/timeframe-tabs';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildForecastSeries } from '@/lib/mock-data';
import { buildLiveForecastChart } from '@/lib/analytics';
import { formatDayMonthId, formatShortDateId } from '@/lib/format';

const HORIZON_OPTIONS = [
  { value: 1, label: 'Horizon 1 Hari (Default)' },
  { value: 2, label: 'Horizon 2 Hari' },
  { value: 3, label: 'Horizon 3 Hari' },
  { value: 5, label: 'Horizon 5 Hari' },
  { value: 7, label: 'Horizon 7 Hari' },
];

const HISTORY_WINDOWS = [
  { value: 7, label: '7H' },
  { value: 14, label: '14H' },
  { value: 30, label: '30H' },
];

function createTickRenderer(predictionDates) {
  return function CustomForecastXAxisTick({ x, y, payload }) {
    const isPrediction = predictionDates.has(payload.value);
    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={16}
          textAnchor="middle"
          fill={isPrediction ? '#EA580C' : '#6E6E73'}
          fontSize={11.5}
          fontWeight={isPrediction ? 600 : 400}
        >
          {payload.value}
        </text>
      </g>
    );
  };
}

function ForecastTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const isPredictionOnly = point.actual === null && point.predicted !== null;

  return (
    <div className="rounded-2xl border border-black/[0.07] bg-white/95 px-3.5 py-2.5 shadow-popover backdrop-blur-md">
      <p className="text-xs font-medium text-[#6E6E73]">{point.fullDate}</p>
      {!isPredictionOnly && point.actual !== null && (
        <p className="mt-0.5 text-sm font-semibold text-[#1D1D1F] tabular-nums">
          Aktual: {point.actual === 0 ? '0 potong (Tutup)' : `${point.actual} potong`}
        </p>
      )}
      {isPredictionOnly && (
        <p className="mt-0.5 text-sm font-semibold text-[#EA580C] tabular-nums">
          Prediksi: {point.predicted === 0 ? '0 potong (Tutup)' : `${point.predicted} potong`}
        </p>
      )}
    </div>
  );
}

export function RecommendationPage() {
  const {
    today,
    dataMode,
    usageHistory,
    recommendation,
    recommendationHistory,
    horizonDays,
    setHorizonDays,
    forecastMode,
    refreshRecommendation,
  } = useStockStore();
  const { showToast } = useToast();

  // Jendela histori aktual yang ditampilkan berdampingan dengan prediksi AI (7H / 14H / 30H)
  const [historyDays, setHistoryDays] = useState(7);

  const { execute: runRefresh, isLoading: isRefreshing } = useAsyncAction(refreshRecommendation);

  const chartSeries = useMemo(() => {
    const base = buildForecastSeries(today, horizonDays, forecastMode, historyDays);
    if (dataMode === 'live' && usageHistory.length > 0) {
      return buildLiveForecastChart(usageHistory, historyDays, recommendation.predictions, base);
    }
    if (Array.isArray(recommendation.predictions) && recommendation.predictions.length > 0) {
      const historyPoints = base.points.filter((point) => !point.isPrediction);
      const livePredPoints = recommendation.predictions.map((point) => ({
        isoDate: point.date,
        date: formatDayMonthId(point.date),
        fullDate: formatShortDateId(point.date),
        actual: null,
        predicted: Math.round(Number(point.predicted_usage) || 0),
        isPrediction: true,
      }));
      const combined = [...historyPoints, ...livePredPoints];
      return {
        ...base,
        points: combined,
        lastPredLabel:
          livePredPoints[livePredPoints.length - 1]?.date || base.lastPredLabel,
        predictionCount: livePredPoints.length,
      };
    }
    return {
      ...base,
      predictionCount: Math.max(3, horizonDays),
    };
  }, [
    dataMode,
    usageHistory,
    today,
    horizonDays,
    forecastMode,
    historyDays,
    recommendation.predictions,
  ]);

  const predictionDateSet = useMemo(() => {
    return new Set(chartSeries.points.filter((p) => p.isPrediction).map((p) => p.date));
  }, [chartSeries.points]);

  const xAxisTick = useMemo(
    () => createTickRenderer(predictionDateSet),
    [predictionDateSet]
  );

  const handleHorizonChange = async (nextHorizon) => {
    const num = Number(nextHorizon);
    setHorizonDays(num);
    try {
      const res = await runRefresh(num);
      if (res) {
        showToast({
          title: 'Rekomendasi diperbarui',
          description: `Saran beli untuk horizon ${num} hari: ${res.recommendedQty} potong.`,
          variant: 'info',
        });
      }
    } catch {
      // Fallback sudah ditangani di store
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header — Horizon selector + Hitung Ulang sesuai kontrak W11 */}
      <PageHeader
        icon={ShoppingCart}
        tone="brand"
        eyebrow="Perencanaan Pembelian"
        title="Rekomendasi Jumlah Beli"
        subtitle="Saran belanja ayam total berbasis model forecasting dan safety stock (satuan potong)"
        actions={
          <>
            <Select
              aria-label="Pilih horizon hari prediksi"
              icon={Calendar}
              value={String(horizonDays)}
              onChange={(e) => handleHorizonChange(e.target.value)}
              disabled={isRefreshing}
              className="h-9 rounded-full text-xs font-semibold"
            >
              {HORIZON_OPTIONS.map((opt) => (
                <option key={opt.value} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleHorizonChange(horizonDays)}
              disabled={isRefreshing}
            >
              {isRefreshing ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              <span>Hitung Ulang</span>
            </Button>
          </>
        }
      />

      {/* Fallback Warning jika ai-service tidak merespons */}
      {recommendation.warning && (
        <div
          role="alert"
          className="relative overflow-hidden rounded-[22px] border border-black/[0.06] bg-white/95 px-4 py-3.5 shadow-card backdrop-blur-md sm:px-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-[#F59E0B]/[0.10] via-[#EA580C]/[0.03] to-transparent"
          />
          <div className="relative flex items-center gap-3.5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F59E0B]/[0.15] text-[#B45309]"
            >
              <AlertTriangle className="h-[18px] w-[18px] stroke-[2]" />
            </span>
            <p className="text-[13px] font-medium leading-relaxed text-[#52525B]">
              {recommendation.warning}
            </p>
          </div>
        </div>
      )}

      {/* Hero Recommendation + Rumus Transparan */}
      <Card className="relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-gradient-to-br from-[#F59E0B]/15 via-[#EA580C]/10 to-transparent blur-2xl"
        />

        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            {recommendation.source === 'forecast' ? (
              <Badge variant="brand">
                <TrendingUp aria-hidden="true" className="h-3 w-3" />
                Model Forecasting Aktif
              </Badge>
            ) : (
              <Badge variant="warning">Fallback Rata-rata 7 Hari Buka</Badge>
            )}
            <p className="mt-4 text-sm font-medium text-[#6E6E73]">
              Saran Beli ({horizonDays} Hari Ke Depan)
            </p>
            <p className="mt-1 text-[42px] font-bold leading-none tracking-[-0.035em] text-[#1D1D1F] tabular-nums sm:text-[50px]">
              {recommendation.recommendedQty}{' '}
              <span className="text-[24px] font-semibold text-[#6E6E73] sm:text-[28px]">
                potong
              </span>
            </p>
            <p className="mt-3 text-[13px] font-medium text-[#6E6E73]">
              Target kebutuhan:{' '}
              <span className="text-[#1D1D1F]">{recommendation.targetDateLabel}</span>
            </p>
          </div>

          {/* Formula Panel */}
          <div className="rounded-[20px] border border-black/[0.05] bg-[#F8F7F4] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3 sm:gap-x-4">
              <div className="rounded-xl bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] ring-1 ring-black/[0.04]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Perkiraan Pemakaian</p>
                <p className="mt-0.5 text-lg font-bold text-[#1D1D1F] tabular-nums">
                  {recommendation.predictedUsage} ptg
                </p>
              </div>

              <span aria-hidden="true" className="text-base font-semibold text-[#86868B]">
                +
              </span>

              <div className="rounded-xl bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] ring-1 ring-black/[0.04]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Safety Stock</p>
                <p className="mt-0.5 text-lg font-bold text-[#1D1D1F] tabular-nums">
                  {recommendation.safetyStock} ptg
                </p>
              </div>

              <span aria-hidden="true" className="text-base font-semibold text-[#86868B]">
                −
              </span>

              <div className="rounded-xl bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] ring-1 ring-black/[0.04]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Sisa Stok Total</p>
                <p className="mt-0.5 text-lg font-bold text-[#1D1D1F] tabular-nums">
                  {recommendation.currentStock} ptg
                </p>
              </div>

              <span aria-hidden="true" className="text-base font-semibold text-[#86868B]">
                =
              </span>

              <div className="rounded-xl bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] px-4 py-2.5 ring-1 ring-[#EA580C]/20">
                <p className="text-[11px] font-semibold text-[#C2410C]">Saran Beli</p>
                <p className="mt-0.5 text-lg font-bold text-[#EA580C] tabular-nums">
                  {recommendation.recommendedQty} ptg
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Chart Card: Pemakaian Aktual vs Prediksi dengan switcher 7H / 14H / 30H */}
      <Card>
        <div className="flex flex-col gap-3.5 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] sm:text-[17px]">
                Pemakaian Aktual vs Prediksi (Potong/Hari)
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73]">
                Histori {historyDays} hari terakhir dibandingkan dengan{' '}
                {chartSeries.predictionCount} hari prediksi ke depan
              </p>
            </div>

            <TimeframeTabs
              options={HISTORY_WINDOWS}
              value={historyDays}
              onChange={setHistoryDays}
              size="sm"
              ariaLabel="Pilih rentang histori aktual grafik prediksi"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#52525B]">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-[2.5px] w-4 rounded-full bg-[#1D1D1F]" />
              Aktual ({historyDays} hari)
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-0 w-4 border-t-2 border-dashed border-[#EA580C]"
              />
              Prediksi
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-0 w-4 border-t-2 border-dashed border-[#D97706]"
              />
              Safety Stock ({recommendation.safetyStock})
            </span>
          </div>
        </div>

        <CardContent className="pt-0">
          <div className="h-[260px] w-full sm:h-[295px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartSeries.points}
                margin={{ top: 18, right: 16, left: -10, bottom: 8 }}
              >
                <CartesianGrid vertical={false} stroke="#F0EFEA" />
                <ReferenceArea
                  x1={chartSeries.todayLabel}
                  x2={chartSeries.lastPredLabel}
                  fill="#FFF7ED"
                  fillOpacity={0.95}
                  label={{
                    value: `${chartSeries.predictionCount} hari prediksi`,
                    position: 'insideTopLeft',
                    fill: '#C2410C',
                    fontSize: 11,
                    fontWeight: 600,
                    offset: 10,
                  }}
                />
                <ReferenceLine
                  x={chartSeries.todayLabel}
                  stroke="#D6D3CD"
                  strokeDasharray="3 3"
                />
                <ReferenceLine
                  y={recommendation.safetyStock}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <XAxis
                  dataKey="date"
                  axisLine={{ stroke: '#EAE8E2' }}
                  tickLine={false}
                  tick={xAxisTick}
                  minTickGap={historyDays >= 30 ? 22 : 12}
                />
                <YAxis
                  domain={[0, 'auto']}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6E6E73', fontSize: 12 }}
                />
                <Tooltip content={<ForecastTooltip />} />
                <Line
                  type="monotone"
                  dataKey="actual"
                  stroke="#1D1D1F"
                  strokeWidth={2.3}
                  dot={historyDays <= 14 ? { r: 2.3, fill: '#1D1D1F' } : false}
                  activeDot={{ r: 5, fill: '#1D1D1F', stroke: '#FFFFFF', strokeWidth: 2 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  stroke="#EA580C"
                  strokeWidth={2.4}
                  strokeDasharray="5 5"
                  dot={{ r: 2.5, fill: '#EA580C' }}
                  activeDot={{ r: 5, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2 }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-[#6E6E73]">
            Catatan: Hari Minggu bernilai 0 potong sesuai jadwal libur operasional outlet.
          </p>
        </CardContent>
      </Card>

      {/* Riwayat Rekomendasi Pembelian */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle id="recommendation-history-title">Riwayat Rekomendasi Pembelian</CardTitle>
        </CardHeader>

        <CardContent>
          {recommendationHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.10] bg-[#FAF9F6] py-10 text-center">
              <p className="text-sm font-semibold text-[#1D1D1F]">
                Belum ada riwayat rekomendasi pembelian
              </p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Klik &ldquo;Hitung Ulang&rdquo; untuk menghasilkan dan menyimpan rekomendasi baru.
              </p>
            </div>
          ) : (
            <ResponsiveTable
              ariaLabelledBy="recommendation-history-title"
              maxHeightClass="max-h-[340px]"
            >
              <TableHeader>
                <tr>
                  <TableHead>Tanggal Hitung</TableHead>
                  <TableHead>Horizon</TableHead>
                  <TableHead>Sumber</TableHead>
                  <TableHead>Prediksi</TableHead>
                  <TableHead>Safety Stock</TableHead>
                  <TableHead>Sisa Stok</TableHead>
                  <TableHead>Saran Beli</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {recommendationHistory.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell dataLabel="Tanggal Hitung" className="font-semibold">
                      {formatShortDateId(row.asOfDate)}
                    </TableCell>
                    <TableCell dataLabel="Horizon" className="tabular-nums">
                      {row.horizonDays} hari
                    </TableCell>
                    <TableCell dataLabel="Sumber">
                      {row.source === 'forecast' ? (
                        <Badge variant="brand">Forecast AI</Badge>
                      ) : (
                        <Badge variant="warning">Fallback 7 Hari</Badge>
                      )}
                    </TableCell>
                    <TableCell dataLabel="Prediksi" className="tabular-nums">
                      {row.predictedUsage} ptg
                    </TableCell>
                    <TableCell dataLabel="Safety Stock" className="tabular-nums">
                      {row.safetyStock} ptg
                    </TableCell>
                    <TableCell dataLabel="Sisa Stok" className="tabular-nums">
                      {row.currentStock} ptg
                    </TableCell>
                    <TableCell
                      dataLabel="Saran Beli"
                      className="whitespace-nowrap font-bold text-[#EA580C] tabular-nums"
                    >
                      {row.recommendedQty} potong
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </ResponsiveTable>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
