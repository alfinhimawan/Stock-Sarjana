import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Flame,
  Lightbulb,
  LineChart as LineChartIcon,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TimeframeTabs } from '@/components/ui/timeframe-tabs';
import { buildAnalyticsTimeframe } from '@/lib/mock-data';
import { buildLiveAnalyticsTimeframe } from '@/lib/analytics';
import { cn } from '@/lib/utils';

const ANALYTICS_TIMEFRAMES = [
  { value: '1w', label: '1Mgg' },
  { value: '1m', label: '1Bln' },
  { value: '3m', label: '3Bln' },
  { value: 'ytd', label: 'YTD' },
  { value: '1y', label: '1Thn' },
];

function UsagePatternTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-2xl border border-black/[0.07] bg-white/95 px-3.5 py-2.5 shadow-popover backdrop-blur-md">
      <p className="text-xs font-medium text-[#6E6E73]">{point.fullLabel}</p>
      <p className="mt-0.5 text-sm font-semibold text-[#1D1D1F] tabular-nums">
        Pemakaian:{' '}
        {point.usage === 0
          ? '0 potong (Tutup)'
          : `${point.usage.toLocaleString('id-ID')} potong`}
      </p>
      {point.subLabel && (
        <p className="mt-0.5 text-[11px] font-semibold text-[#EA580C]">{point.subLabel}</p>
      )}
    </div>
  );
}

function PeakLabel({ x, y, value, index, peakIndex }) {
  if (index !== peakIndex || value === 0) return null;
  return (
    <text x={x} y={y - 10} textAnchor="middle" fill="#C2410C" fontSize={11} fontWeight={600}>
      {Number(value).toLocaleString('id-ID')}
    </text>
  );
}

export function AnalyticsDashboardPage() {
  const { today, dataMode, usageHistory, minStock } = useStockStore();
  const { showToast } = useToast();
  const [rangeKey, setRangeKey] = useState('1m');

  const streamlitUrl =
    import.meta.env.VITE_STREAMLIT_DASHBOARD_URL || 'https://stoksarjana-analytics.streamlit.app';
  const isStreamlitConfigured = Boolean(streamlitUrl);
  const isLiveAnalytics = dataMode === 'live' && usageHistory.length > 0;

  const analytics = useMemo(() => {
    if (isLiveAnalytics) {
      const liveResult = buildLiveAnalyticsTimeframe(usageHistory, rangeKey);
      if (liveResult) return liveResult;
    }
    return buildAnalyticsTimeframe(today, rangeKey);
  }, [isLiveAnalytics, usageHistory, today, rangeKey]);

  const periodBands = useMemo(() => {
    if (!analytics.showPeriodBands || analytics.series.length === 0) return [];
    const bands = [];
    let startIdx = 0;
    for (let i = 1; i <= analytics.series.length; i += 1) {
      const prev = analytics.series[i - 1];
      const curr = analytics.series[i];
      if (!curr || curr.period !== prev.period) {
        bands.push({
          key: `${analytics.series[startIdx].key}-${prev.key}`,
          x1: analytics.series[startIdx].label,
          x2: curr ? curr.label : prev.label,
          period: prev.period,
        });
        startIdx = i;
      }
    }
    return bands;
  }, [analytics.series, analytics.showPeriodBands]);

  const handleOpenStreamlit = () => {
    if (isStreamlitConfigured) {
      window.open(streamlitUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    showToast({
      title: 'Tautan Streamlit belum dikonfigurasi',
      description:
        'Tambahkan VITE_STREAMLIT_DASHBOARD_URL di file .env untuk membuka dasbor Streamlit tim Data Science.',
      variant: 'info',
    });
  };

  const trendPositive = analytics.trendPct >= 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={LineChartIcon}
        tone="brand"
        eyebrow="Wawasan Data Science"
        title="Dasbor Analisis Pemakaian"
        subtitle="Visualisasi pola pemakaian ayam dan tren perbandingan per minggu, bulan, 3 bulan, hingga YTD"
        actions={
          <Button variant="outline" onClick={handleOpenStreamlit}>
            <ExternalLink aria-hidden="true" className="h-4 w-4 text-[#52525B]" />
            <span>Buka di Streamlit</span>
          </Button>
        }
      />

      {/* Apple Timeframe Bar & Status */}
      <Card className="p-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <TimeframeTabs
              options={ANALYTICS_TIMEFRAMES}
              value={rangeKey}
              onChange={setRangeKey}
              ariaLabel="Pilih rentang waktu analisis pemakaian"
            />
            <span className="text-xs font-medium text-[#6E6E73]">{analytics.rangeLabel}</span>
          </div>

          {isStreamlitConfigured ? (
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#16A34A]/[0.11] px-3.5 py-1.5 text-xs font-semibold text-[#15803D] sm:self-auto">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span>Terhubung ke Streamlit</span>
            </span>
          ) : isLiveAnalytics ? (
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#16A34A]/[0.11] px-3.5 py-1.5 text-xs font-semibold text-[#15803D] sm:self-auto">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span>Data Historis Live (core-api)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#F2F1EC] px-3.5 py-1.5 text-xs font-semibold text-[#52525B] sm:self-auto">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#EA580C]" />
              <span>Pratinjau Data Lokal</span>
            </span>
          )}
        </div>
      </Card>

      {/* 3 Dynamic KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5 hover:shadow-card-hover">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-[#6E6E73]">{analytics.avgTitle}</p>
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EA580C]/[0.10] text-[#EA580C]"
            >
              <TrendingUp className="h-[18px] w-[18px]" />
            </span>
          </div>
          <p className="mt-2.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums sm:text-[30px]">
            {analytics.average.toLocaleString('id-ID')}{' '}
            <span className="text-[15px] font-semibold text-[#6E6E73]">{analytics.unitSuffix}</span>
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold tabular-nums">
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5',
                trendPositive
                  ? 'bg-[#16A34A]/[0.11] text-[#15803D]'
                  : 'bg-[#DC2626]/[0.10] text-[#DC2626]'
              )}
            >
              {trendPositive ? (
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownRight aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {trendPositive ? '+' : '−'}
              {Math.abs(analytics.trendPct).toString().replace('.', ',')}%
            </span>
            <span className="font-normal text-[#6E6E73]">{analytics.trendCompareLabel}</span>
          </div>
        </Card>

        <Card className="p-5 hover:shadow-card-hover">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-[#6E6E73]">{analytics.peakTitle}</p>
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F59E0B]/[0.15] text-[#B45309]"
            >
              <Flame className="h-[18px] w-[18px]" />
            </span>
          </div>
          <p className="mt-2.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums sm:text-[30px]">
            {analytics.peakLabel}{' '}
            <span className="text-[17px] font-semibold text-[#EA580C]">
              ({analytics.peakUsage.toLocaleString('id-ID')} ptg)
            </span>
          </p>
          <p className="mt-2.5 text-xs text-[#6E6E73]">
            Puncak pemakaian pada rentang terpilih
          </p>
        </Card>

        <Card className="p-5 hover:shadow-card-hover">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-[#6E6E73]">Safety Stock Aktif</p>
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#16A34A]/[0.11] text-[#15803D]"
            >
              <ShieldCheck className="h-[18px] w-[18px]" />
            </span>
          </div>
          <p className="mt-2.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums sm:text-[30px]">
            {minStock} <span className="text-[15px] font-semibold text-[#6E6E73]">potong</span>
          </p>
          <p className="mt-2.5 text-xs text-[#6E6E73]">Ambang cadangan harian total</p>
        </Card>
      </div>

      {/* Main Chart Card */}
      <Card>
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 pb-2">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] sm:text-[17px]">
              {analytics.granularity === 'day'
                ? 'Pola Pemakaian Ayam Harian'
                : analytics.granularity === 'week'
                  ? 'Tren Pemakaian Ayam Mingguan (3 Bulan)'
                  : 'Tren Pemakaian Ayam Bulanan'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6E6E73]">{analytics.rangeLabel}</p>
          </div>

          {analytics.showPeriodBands ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#52525B]">
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#FFEDD5]" />
                Hari Kuliah
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#E7E5DF]" />
                Akhir Pekan / Libur
              </span>
            </div>
          ) : (
            <span className="text-xs font-medium text-[#6E6E73]">
              Agregasi {analytics.granularity === 'week' ? 'per minggu' : 'per bulan'}
            </span>
          )}
        </div>

        <CardContent>
          <p className="mb-1 text-[11px] font-medium text-[#6E6E73]">{analytics.yAxisUnit}</p>
          <div className="h-[255px] w-full sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={analytics.series}
                margin={{ top: 20, right: 16, left: -4, bottom: 4 }}
              >
                {periodBands.map((band) => (
                  <ReferenceArea
                    key={band.key}
                    x1={band.x1}
                    x2={band.x2}
                    fill={band.period === 'kuliah' ? '#FFF7ED' : '#EFECE6'}
                    fillOpacity={0.95}
                  />
                ))}
                <CartesianGrid vertical={false} stroke="#E7E5DF" strokeOpacity={0.7} />
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: '#EAE8E2' }}
                  tickLine={false}
                  tick={{ fill: '#6E6E73', fontSize: 11.5 }}
                  minTickGap={20}
                />
                <YAxis
                  domain={[0, 'auto']}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6E6E73', fontSize: 11.5 }}
                  tickFormatter={(v) => Number(v).toLocaleString('id-ID')}
                />
                <Tooltip content={<UsagePatternTooltip />} />
                <Line
                  type={analytics.granularity === 'day' ? 'linear' : 'monotone'}
                  dataKey="usage"
                  stroke="#EA580C"
                  strokeWidth={2.4}
                  dot={{ r: 2.5, fill: '#FFFFFF', stroke: '#EA580C', strokeWidth: 1.7 }}
                  activeDot={{ r: 5, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2 }}
                  label={(props) => <PeakLabel {...props} peakIndex={analytics.peakIndex} />}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-black/[0.05] bg-[#F8F7F4] px-4 py-3.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F59E0B]/[0.16] text-[#B45309]"
            >
              <Lightbulb className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1D1D1F]">Temuan analisis</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#52525B]">
                {analytics.insightText} Pertahankan safety stock total{' '}
                <strong className="text-[#1D1D1F]">{minStock} potong</strong>.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
