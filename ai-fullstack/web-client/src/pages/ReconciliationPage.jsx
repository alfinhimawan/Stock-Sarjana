import { useMemo, useRef, useState } from 'react';
import { BarChart2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TimeframeTabs } from '@/components/ui/timeframe-tabs';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildReconciliationByTimeframe } from '@/lib/mock-data';
import { formatFileSize, formatSignedPotong } from '@/lib/format';
import { cn } from '@/lib/utils';

const RECON_TIMEFRAMES = [
  { value: '1w', label: '1Mgg' },
  { value: '1m', label: '1Bln' },
  { value: '3m', label: '3Bln' },
  { value: 'ytd', label: 'YTD' },
];

function ReconciliationTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const diff = point.kitchen - point.pos;
  return (
    <div className="rounded-2xl border border-black/[0.07] bg-white/95 px-3.5 py-2.5 shadow-popover backdrop-blur-md">
      <p className="text-xs font-medium text-[#6E6E73]">{point.fullLabel}</p>
      <div className="mt-1.5 space-y-1 text-xs tabular-nums">
        <p className="flex items-center justify-between gap-4 text-[#1D1D1F]">
          <span>Catatan Dapur</span>
          <span className="font-semibold">{point.kitchen.toLocaleString('id-ID')} potong</span>
        </p>
        <p className="flex items-center justify-between gap-4 text-[#EA580C]">
          <span>Kasir D&apos;Retail</span>
          <span className="font-semibold">{point.pos.toLocaleString('id-ID')} potong</span>
        </p>
        <p className="mt-1 flex items-center justify-between gap-4 border-t border-black/[0.06] pt-1 font-semibold">
          <span className="text-[#6E6E73]">Selisih</span>
          <span
            className={cn(
              diff === 0 ? 'text-[#15803D]' : diff > 0 ? 'text-[#B45309]' : 'text-[#DC2626]'
            )}
          >
            {formatSignedPotong(diff)}
          </span>
        </p>
      </div>
    </div>
  );
}

export function ReconciliationPage() {
  const { today, reconciliation, processDretailComparison } = useStockStore();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [pendingFile, setPendingFile] = useState(null);
  const [rangeKey, setRangeKey] = useState('1w');
  const [showAllRows, setShowAllRows] = useState(false);

  const { execute: runComparison, isLoading: isProcessing } =
    useAsyncAction(processDretailComparison);

  const displayedFile = useMemo(() => {
    if (pendingFile) {
      const ext = pendingFile.name.split('.').pop()?.toUpperCase() || 'XLSX';
      return {
        name: pendingFile.name,
        sizeLabel: formatFileSize(pendingFile.size),
        typeLabel: ext === 'CSV' ? 'CSV' : 'XLSX',
        isPending: true,
      };
    }
    if (reconciliation.file) {
      return { ...reconciliation.file, isPending: false };
    }
    return null;
  }, [pendingFile, reconciliation.file]);

  const viewData = useMemo(
    () => buildReconciliationByTimeframe(today, reconciliation.series, rangeKey),
    [today, reconciliation.series, rangeKey]
  );

  const tableRows = useMemo(() => {
    const desc = [...viewData.series].reverse();
    if (showAllRows || desc.length <= 4) return desc;
    return desc.slice(0, 4);
  }, [viewData.series, showAllRows]);

  const summary = useMemo(() => {
    let matched = 0;
    let mismatched = 0;
    let netDiff = 0;
    viewData.series.forEach((row) => {
      const diff = row.kitchen - row.pos;
      netDiff += diff;
      if (diff === 0) matched += 1;
      else mismatched += 1;
    });
    return { matched, mismatched, netDiff };
  }, [viewData.series]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validExt = /\.(xlsx|xls|csv)$/i.test(file.name);
    if (!validExt) {
      showToast({
        title: 'Format file tidak didukung',
        description: "Unggah file ekspor Sales by Item D'Retail berformat XLSX atau CSV.",
        variant: 'error',
      });
      return;
    }

    setPendingFile(file);
    showToast({
      title: 'File siap diproses',
      description: `${file.name} dipilih. Klik "Proses Perbandingan" untuk mencocokkan data.`,
      variant: 'info',
    });
  };

  const handleProcess = async () => {
    if (!pendingFile) {
      fileInputRef.current?.click();
      return;
    }

    try {
      await runComparison(pendingFile);
      setPendingFile(null);
      setRangeKey('1w');
      showToast({
        title: 'Perbandingan selesai',
        description: "Data pemakaian dapur telah dicocokkan dengan catatan kasir D'Retail.",
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal memproses perbandingan',
        description: err?.message || 'Periksa kembali format file yang diunggah.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={BarChart2}
        tone="amber"
        eyebrow="Rekonsiliasi Penjualan"
        title="Bandingkan Catatan Dapur & Kasir"
        subtitle="Unggah file ekspor Sales by Item D'Retail untuk mencocokkan pemakaian dapur dengan kasir."
        actions={
          reconciliation.isDemo ? (
            <Badge variant="neutral">Data Contoh • {viewData.titleSuffix}</Badge>
          ) : (
            <Badge variant="success">File Terproses</Badge>
          )
        }
      />

      {/* File Upload Bar Card */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              aria-hidden="true"
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]',
                displayedFile
                  ? 'bg-[#16A34A]/[0.11] text-[#15803D]'
                  : 'bg-[#F2F1EC] text-[#6E6E73]'
              )}
            >
              {displayedFile ? (
                <FileSpreadsheet className="h-5 w-5" />
              ) : (
                <Upload className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              {displayedFile ? (
                <>
                  <p className="truncate text-sm font-semibold text-[#1D1D1F]">
                    {displayedFile.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6E6E73]">
                    {displayedFile.sizeLabel} • {displayedFile.typeLabel}
                    {displayedFile.isPending ? ' • Belum diproses' : ' • Aktif'}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#1D1D1F]">
                    Belum ada file D&apos;Retail yang diunggah
                  </p>
                  <p className="mt-0.5 text-xs text-[#6E6E73]">
                    Unggah file ekspor Sales by Item (.xlsx atau .csv) untuk rekonsiliasi
                  </p>
                </>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="visually-hidden"
            aria-label="Pilih file Sales by Item D'Retail"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="flex-1 sm:flex-none"
            >
              {displayedFile ? 'Ganti File' : 'Pilih File'}
            </Button>
            <Button
              variant="default"
              onClick={handleProcess}
              disabled={isProcessing || (!pendingFile && Boolean(displayedFile))}
              className="flex-1 sm:flex-none"
            >
              {isProcessing ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                'Proses Perbandingan'
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Ringkasan Cepat Rekonsiliasi (mengikuti rentang aktif) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6E6E73]">{viewData.periodWord} Cocok</p>
          <p className="mt-1.5 text-2xl font-bold text-[#15803D] tabular-nums">
            {summary.matched} {viewData.periodWord.toLowerCase()}
          </p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6E6E73]">{viewData.periodWord} Ada Selisih</p>
          <p className="mt-1.5 text-2xl font-bold text-[#B45309] tabular-nums">
            {summary.mismatched} {viewData.periodWord.toLowerCase()}
          </p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Akumulasi Selisih (Dapur − Kasir)</p>
          <p
            className={cn(
              'mt-1.5 text-2xl font-bold tabular-nums',
              summary.netDiff === 0
                ? 'text-[#15803D]'
                : summary.netDiff > 0
                  ? 'text-[#B45309]'
                  : 'text-[#DC2626]'
            )}
          >
            {formatSignedPotong(summary.netDiff)}
          </p>
        </Card>
      </div>

      {/* Grouped Bar Chart Card with Apple Timeframe Switcher */}
      <Card>
        <div className="flex flex-col gap-3.5 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] sm:text-[17px]">
                Dapur vs Kasir D&apos;Retail ({viewData.titleSuffix})
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73]">{viewData.rangeText}</p>
            </div>

            <TimeframeTabs
              options={RECON_TIMEFRAMES}
              value={rangeKey}
              onChange={(next) => {
                setRangeKey(next);
                setShowAllRows(false);
              }}
              ariaLabel="Pilih rentang waktu perbandingan dapur dan kasir"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#52525B]">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#1D1D1F]" />
              Catatan Dapur
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#EA580C]" />
              Kasir D&apos;Retail
            </span>
          </div>
        </div>

        <CardContent className="pt-0">
          <p className="mb-1 text-[11px] font-medium text-[#6E6E73]">Potong</p>
          <div className="h-[245px] w-full sm:h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={viewData.series}
                barGap={6}
                margin={{ top: 8, right: 8, left: -4, bottom: 4 }}
              >
                <CartesianGrid vertical={false} stroke="#F0EFEA" />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={{ stroke: '#EAE8E2' }}
                  tickLine={false}
                  tick={{ fill: '#6E6E73', fontSize: 12 }}
                />
                <YAxis
                  domain={[0, 'auto']}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6E6E73', fontSize: 11.5 }}
                  tickFormatter={(v) => Number(v).toLocaleString('id-ID')}
                />
                <Tooltip content={<ReconciliationTooltip />} cursor={{ fill: '#F8F7F4' }} />
                <Bar
                  dataKey="kitchen"
                  name="Catatan Dapur"
                  fill="#1D1D1F"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={22}
                />
                <Bar
                  dataKey="pos"
                  name="Kasir D'Retail"
                  fill="#EA580C"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Comparison Table Card (syncs with selected timeframe) */}
      <Card>
        <div className="flex items-center justify-between gap-3 p-5 sm:p-6 pb-4">
          <h2
            id="reconciliation-table-title"
            className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]"
          >
            Rincian Perbandingan per {viewData.periodWord}
          </h2>
          {viewData.series.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="rounded-full bg-[#F2F1EC] px-3 py-1 text-xs font-semibold text-[#52525B] transition-colors hover:bg-[#E7E5DE] hover:text-[#1D1D1F]"
            >
              {showAllRows
                ? 'Tampilkan 4 terbaru'
                : `Lihat semua (${viewData.series.length})`}
            </button>
          )}
        </div>

        <CardContent>
          <ResponsiveTable
            ariaLabelledBy="reconciliation-table-title"
            maxHeightClass="max-h-[360px]"
          >
            <TableHeader>
              <tr>
                <TableHead>Periode</TableHead>
                <TableHead>Dapur (Potong)</TableHead>
                <TableHead>Kasir D&apos;Retail (Potong)</TableHead>
                <TableHead>Selisih</TableHead>
                <TableHead>Status</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {tableRows.map((row) => {
                const diff = row.kitchen - row.pos;
                return (
                  <TableRow key={row.key}>
                    <TableCell dataLabel="Periode" className="font-medium text-[#52525B]">
                      {row.fullLabel}
                    </TableCell>
                    <TableCell
                      dataLabel="Dapur (Potong)"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {row.kitchen.toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell
                      dataLabel="Kasir D'Retail (Potong)"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {row.pos.toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell
                      dataLabel="Selisih"
                      className={cn(
                        'whitespace-nowrap font-semibold tabular-nums',
                        diff === 0
                          ? 'text-[#15803D]'
                          : diff > 0
                            ? 'text-[#B45309]'
                            : 'text-[#DC2626]'
                      )}
                    >
                      {formatSignedPotong(diff)}
                    </TableCell>
                    <TableCell dataLabel="Status">
                      {diff === 0 ? (
                        <Badge variant="success">Cocok</Badge>
                      ) : diff > 0 ? (
                        <Badge variant="warning">Ada Selisih</Badge>
                      ) : (
                        <Badge variant="danger">Ada Selisih</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </ResponsiveTable>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6E73]">
            <span>Selisih = Dapur − Kasir D&apos;Retail</span>
            <span>{viewData.rangeText}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
