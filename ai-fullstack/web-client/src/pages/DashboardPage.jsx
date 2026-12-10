import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronRight,
  LayoutGrid,
  Package,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useStockStore } from '@/context/StockStoreContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatFullDateId, formatRupiah, formatShortDateId } from '@/lib/format';
import { cn } from '@/lib/utils';

const TYPE_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'in', label: 'Masuk' },
  { id: 'out', label: 'Keluar' },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    today,
    itemBalances,
    lowStockItems,
    openingStock,
    minStock,
    cumulativeIn,
    cumulativeOut,
    todayIn,
    todayOut,
    todayPurchaseValue,
    todayShift1Out,
    todayShift2Out,
    currentStock,
    isBelowMin,
    movements,
  } = useStockStore();

  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(today);

  const availableDates = useMemo(() => {
    const unique = Array.from(new Set([today, ...movements.map((m) => m.date)]));
    return unique.sort((a, b) => b.localeCompare(a));
  }, [today, movements]);

  const filteredMovements = useMemo(() => {
    return movements.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (dateFilter !== 'all' && item.date !== dateFilter) return false;
      return true;
    });
  }, [movements, typeFilter, dateFilter]);

  const stockLevelPct = useMemo(() => {
    if (minStock <= 0) return 100;
    return Math.min(100, Math.max(6, Math.round((currentStock / minStock) * 100)));
  }, [currentStock, minStock]);

  const showWarningBanner = isBelowMin || lowStockItems.length > 0;

  return (
    <div className="space-y-6">
      {/* Page Header — tanggal otomatis WIB real-time */}
      <PageHeader
        icon={LayoutGrid}
        eyebrow="Ringkasan Operasional"
        title="Dashboard & Sisa Stok"
        subtitle={formatFullDateId(today)}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => navigate('/stok-keluar')}
              className="flex-1 sm:flex-none"
            >
              Catat Stok Keluar
            </Button>
            <Button
              variant="default"
              onClick={() => navigate('/stok-masuk')}
              className="flex-1 sm:flex-none"
            >
              <Plus aria-hidden="true" className="h-4 w-4 stroke-[2.3]" />
              Catat Stok Masuk
            </Button>
          </>
        }
      />

      {/* Minimum Stock Warning Banner (Total atau Per Potongan) */}
      {showWarningBanner && (
        <div
          role="alert"
          className="relative overflow-hidden rounded-[22px] border border-black/[0.06] bg-white/95 px-4 py-4 shadow-card backdrop-blur-md sm:px-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-80 bg-gradient-to-r from-[#F59E0B]/[0.11] via-[#EA580C]/[0.04] to-transparent"
          />

          <div className="relative flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
            <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#F59E0B]/20 to-[#EA580C]/15 text-[#C2410C] ring-1 ring-inset ring-[#EA580C]/20"
              >
                <AlertTriangle className="h-5 w-5 stroke-[2]" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14.5px] font-semibold leading-snug tracking-[-0.015em] text-[#1D1D1F]">
                    {isBelowMin
                      ? 'Stok Ayam di Bawah Batas Minimum'
                      : `${lowStockItems.length} Potongan Ayam di Bawah Batas Minimum`}
                  </p>
                  {isBelowMin && (
                    <Badge variant="danger">
                      Kurang {Math.max(0, minStock - currentStock)} potong
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[#6E6E73]">
                  {isBelowMin ? (
                    <>
                      Sisa stok total saat ini{' '}
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        {currentStock} potong
                      </span>{' '}
                      di bawah safety stock (
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        {minStock} potong
                      </span>
                      ). Segera siapkan pembelian.
                    </>
                  ) : (
                    <>
                      Potongan perlu diperhatikan:{' '}
                      <span className="font-semibold text-[#1D1D1F]">
                        {lowStockItems.map((it) => `${it.name} (${it.balance})`).join(', ')}
                      </span>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            <Link
              to="/rekomendasi-beli"
              className="group inline-flex h-9 w-full shrink-0 items-center justify-center gap-1 rounded-full bg-[#EA580C]/[0.10] px-4 text-[13px] font-semibold tracking-[-0.01em] text-[#C2410C] transition-all hover:bg-[#EA580C]/[0.16] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 sm:w-auto"
            >
              <span>Lihat Rekomendasi Beli</span>
              <ChevronRight
                aria-hidden="true"
                className="h-4 w-4 stroke-[2.2] transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      )}

      {/* 4 Elevated KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Sisa Stok Ayam Total */}
        <Card className="flex min-h-[180px] flex-col justify-between p-5 hover:shadow-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-[#6E6E73]">Sisa Stok Ayam (Total)</p>
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]',
                  isBelowMin
                    ? 'bg-[#DC2626]/[0.10] text-[#DC2626]'
                    : 'bg-[#16A34A]/[0.10] text-[#15803D]'
                )}
              >
                <Package className="h-[18px] w-[18px] stroke-[2]" />
              </span>
            </div>

            <p className="mt-2 text-[31px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums">
              {currentStock}{' '}
              <span className="text-[18px] font-semibold text-[#6E6E73]">potong</span>
            </p>

            <div className="mt-2.5 flex items-center gap-2.5">
              {isBelowMin ? (
                <Badge variant="danger">Di bawah batas</Badge>
              ) : (
                <Badge variant="success">Stok aman</Badge>
              )}
              <div
                aria-hidden="true"
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F2F1EC]"
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    isBelowMin
                      ? 'bg-gradient-to-r from-[#EF4444] to-[#EA580C]'
                      : 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]'
                  )}
                  style={{ width: `${stockLevelPct}%` }}
                />
              </div>
            </div>
          </div>

          <p className="mt-4 border-t border-black/[0.05] pt-3 text-xs text-[#6E6E73] tabular-nums">
            Awal {openingStock} + Masuk {cumulativeIn} − Keluar {cumulativeOut}
          </p>
        </Card>

        {/* Card 2: Batas Stok Minimum */}
        <Card className="flex min-h-[180px] flex-col justify-between p-5 hover:shadow-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-[#6E6E73]">Batas Stok Minimum</p>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F59E0B]/[0.14] text-[#B45309]"
              >
                <ShieldCheck className="h-[18px] w-[18px] stroke-[2]" />
              </span>
            </div>

            <p className="mt-2 text-[31px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums">
              {minStock}{' '}
              <span className="text-[18px] font-semibold text-[#6E6E73]">potong</span>
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3 text-xs text-[#6E6E73]">
            <span>Safety stock total aktif</span>
            <Link to="/pengaturan-stok" className="font-semibold text-[#EA580C] hover:underline">
              Atur
            </Link>
          </div>
        </Card>

        {/* Card 3: Stok Masuk Hari Ini (strictly today) */}
        <Card className="flex min-h-[180px] flex-col justify-between p-5 hover:shadow-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-[#6E6E73]">Stok Masuk Hari Ini</p>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#16A34A]/[0.11] text-[#15803D]"
              >
                <ArrowDownLeft className="h-[18px] w-[18px] stroke-[2]" />
              </span>
            </div>

            <p className="mt-2 text-[31px] font-bold leading-tight tracking-[-0.03em] text-[#15803D] tabular-nums">
              +{todayIn}{' '}
              <span className="text-[18px] font-semibold text-[#15803D]/75">potong</span>
            </p>
          </div>

          <p className="mt-4 border-t border-black/[0.05] pt-3 text-xs text-[#6E6E73] tabular-nums">
            Belanja{' '}
            <span className="font-semibold text-[#1D1D1F]">
              {formatRupiah(todayPurchaseValue)}
            </span>
          </p>
        </Card>

        {/* Card 4: Stok Keluar Hari Ini (strictly today, Shift 1 & Shift 2) */}
        <Card className="flex min-h-[180px] flex-col justify-between p-5 hover:shadow-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-[#6E6E73]">Stok Keluar Hari Ini</p>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EA580C]/[0.10] text-[#C2410C]"
              >
                <ArrowUpRight className="h-[18px] w-[18px] stroke-[2]" />
              </span>
            </div>

            <p className="mt-2 text-[31px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums">
              −{todayOut}{' '}
              <span className="text-[18px] font-semibold text-[#6E6E73]">potong</span>
            </p>
          </div>

          <p className="mt-4 border-t border-black/[0.05] pt-3 text-xs text-[#6E6E73] tabular-nums">
            Shift 1: {todayShift1Out} • Shift 2: {todayShift2Out}
          </p>
        </Card>
      </div>

      {/* Rincian Sisa Stok per 6 Potongan Resmi */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Sisa Stok per Potongan Ayam
            </h2>
            <p className="mt-0.5 text-xs text-[#6E6E73]">
              Pemantauan ambang minimum tiap potongan sesuai parameter Data Science
            </p>
          </div>
          <Badge variant={lowStockItems.length > 0 ? 'warning' : 'success'}>
            {lowStockItems.length > 0
              ? `${lowStockItems.length} potongan di bawah ambang`
              : 'Semua potongan aman'}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {itemBalances.map((cut) => {
            const pct =
              cut.minStock > 0
                ? Math.min(100, Math.max(8, Math.round((cut.balance / cut.minStock) * 100)))
                : 100;
            return (
              <div
                key={cut.itemId}
                className={cn(
                  'rounded-2xl border p-3.5 transition-colors',
                  cut.isBelowMin
                    ? 'border-[#DC2626]/18 bg-[#FEF2F2]/55'
                    : 'border-black/[0.05] bg-[#F8F7F4]'
                )}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate text-xs font-semibold text-[#1D1D1F]">{cut.name}</p>
                  <span
                    aria-label={cut.isBelowMin ? 'Di bawah batas minimum' : 'Aman'}
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      cut.isBelowMin ? 'bg-[#DC2626]' : 'bg-[#16A34A]'
                    )}
                  />
                </div>
                <p className="mt-2 text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] tabular-nums">
                  {cut.balance}{' '}
                  <span className="text-[11px] font-medium text-[#6E6E73]">ptg</span>
                </p>
                <div
                  aria-hidden="true"
                  className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/[0.06]"
                >
                  <div
                    className={cn(
                      'h-full rounded-full',
                      cut.isBelowMin ? 'bg-[#DC2626]' : 'bg-[#16A34A]'
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#6E6E73] tabular-nums">
                  Min: {cut.minStock} ptg
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Riwayat Mutasi Stok */}
      <Card>
        <div className="flex flex-col gap-3.5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2
              id="movements-table-title"
              className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]"
            >
              Riwayat Mutasi Stok
            </h2>
            <p className="mt-0.5 text-xs text-[#6E6E73]">
              Catatan pergerakan stok masuk dan pemakaian dapur urut waktu input terbaru
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter tipe mutasi stok"
              className="inline-flex rounded-full bg-[#F2F1EC] p-1"
            >
              {TYPE_FILTERS.map((filter) => {
                const active = typeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(filter.id)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                      active
                        ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(28,25,23,0.08)]'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    )}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <Select
              aria-label="Filter tanggal mutasi stok"
              icon={Calendar}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 rounded-full text-xs font-semibold"
            >
              <option value="all">Semua tanggal</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {d === today ? `Hari ini (${formatShortDateId(d)})` : formatShortDateId(d)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <CardContent className="pt-0">
          {filteredMovements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.10] bg-[#FAF9F6] py-10 text-center">
              <p className="text-sm font-semibold text-[#1D1D1F]">Belum ada mutasi stok</p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Ubah filter atau catat transaksi stok masuk/keluar baru.
              </p>
            </div>
          ) : (
            <ResponsiveTable ariaLabelledBy="movements-table-title" maxHeightClass="max-h-[380px]">
              <TableHeader>
                <tr>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead>Jumlah</TableHead>
                  <TableHead>Potongan & Keterangan</TableHead>
                  <TableHead>Sisa Total</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {filteredMovements.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell dataLabel="Waktu" className="font-semibold tabular-nums">
                      {dateFilter === 'all'
                        ? `${formatShortDateId(item.date)} • ${item.time}`
                        : item.time}
                    </TableCell>
                    <TableCell dataLabel="Tipe">
                      {item.type === 'in' ? (
                        <Badge variant="success">Masuk</Badge>
                      ) : (
                        <Badge variant="neutral">Keluar</Badge>
                      )}
                    </TableCell>
                    <TableCell
                      dataLabel="Jumlah"
                      className={cn(
                        'whitespace-nowrap font-semibold tabular-nums',
                        item.type === 'in' ? 'text-[#15803D]' : 'text-[#1D1D1F]'
                      )}
                    >
                      {item.type === 'in' ? `+${item.quantity} potong` : `−${item.quantity} potong`}
                    </TableCell>
                    <TableCell dataLabel="Potongan & Keterangan" className="text-[#52525B]">
                      {item.description}
                    </TableCell>
                    <TableCell
                      dataLabel="Sisa Total"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {item.remainingAfter !== null ? `${item.remainingAfter} potong` : '—'}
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
