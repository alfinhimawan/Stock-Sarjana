import { useMemo, useState } from 'react';
import { AlertCircle, Calendar, Loader2, Package, Upload } from 'lucide-react';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, InputWithSuffix, Label, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatShortDateId, formatSlashDateId, isFutureDateWib } from '@/lib/format';
import { cn } from '@/lib/utils';

// Hanya 2 shift resmi sesuai skema PostgreSQL core-api (CHECK shift IN (1, 2))
const SHIFT_OPTIONS = [
  { id: 1, label: 'Shift 1 (Pagi)' },
  { id: 2, label: 'Shift 2 (Sore)' },
];

export function StockOutPage() {
  const { today, itemBalances, stockOutList, addStockOut } = useStockStore();
  const { showToast } = useToast();

  const [usageDate, setUsageDate] = useState(today);
  const [selectedItemId, setSelectedItemId] = useState(String(itemBalances[0]?.itemId || 1));
  const [selectedShift, setSelectedShift] = useState(1);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [dateError, setDateError] = useState('');
  const [qtyTouched, setQtyTouched] = useState(false);

  const [shiftFilter, setShiftFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  const { execute: submitStockOut, isLoading: isSubmitting } = useAsyncAction(addStockOut);

  const selectedBalance = useMemo(() => {
    return (
      itemBalances.find((row) => String(row.itemId) === selectedItemId) || itemBalances[0]
    );
  }, [itemBalances, selectedItemId]);

  const availableForCut = selectedBalance?.balance ?? 0;
  const numericQty = quantity === '' ? 0 : Number(quantity);
  const exceedsStock = numericQty > availableForCut;

  const qtyError = useMemo(() => {
    if (exceedsStock) {
      return `Jumlah keluar melebihi sisa stok ${selectedBalance?.name || 'potongan ini'} (${availableForCut} potong).`;
    }
    if (qtyTouched && (!quantity || !Number.isInteger(numericQty) || numericQty < 1)) {
      return 'Jumlah ayam keluar harus bilangan bulat minimal 1 potong.';
    }
    return '';
  }, [exceedsStock, selectedBalance?.name, availableForCut, qtyTouched, quantity, numericQty]);

  const availableDates = useMemo(() => {
    const unique = Array.from(new Set(stockOutList.map((item) => item.usageDate)));
    return unique.sort((a, b) => b.localeCompare(a));
  }, [stockOutList]);

  const filteredHistory = useMemo(() => {
    return stockOutList.filter((item) => {
      if (shiftFilter !== 'all' && String(item.shift) !== shiftFilter) return false;
      if (dateFilter !== 'all' && item.usageDate !== dateFilter) return false;
      return true;
    });
  }, [stockOutList, shiftFilter, dateFilter]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setQtyTouched(true);
    setDateError('');

    if (!usageDate) {
      setDateError('Tanggal pemakaian wajib diisi.');
      return;
    }
    if (isFutureDateWib(usageDate)) {
      setDateError('Tanggal pemakaian tidak boleh melebihi hari ini.');
      return;
    }
    if (!quantity || numericQty < 1 || exceedsStock || !selectedBalance) {
      return;
    }

    const shiftObj = SHIFT_OPTIONS.find((s) => s.id === selectedShift) || SHIFT_OPTIONS[0];

    try {
      await submitStockOut({
        usageDate,
        shift: shiftObj.id,
        shiftLabel: shiftObj.label,
        itemId: selectedBalance.itemId,
        quantity: numericQty,
        note,
      });

      showToast({
        title: 'Stok keluar tersimpan',
        description: `−${numericQty} potong ${selectedBalance.name} (${shiftObj.label}) berhasil dicatat.`,
        variant: 'success',
      });
      setQuantity('');
      setNote('');
      setQtyTouched(false);
    } catch (err) {
      showToast({
        title: 'Gagal mencatat stok keluar',
        description: err?.message || 'Periksa kembali jumlah stok yang tersedia.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={Upload}
        tone="brand"
        eyebrow="Pemakaian Dapur"
        title="Catat Stok Keluar"
        subtitle="Catat pemakaian bahan baku ayam per shift dan per potongan dari dapur."
      />

      {/* Main 2-column layout — tinggi Riwayat Stok Keluar otomatis mengikuti Input Pemakaian Dapur di desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Left Card: Input Pemakaian Dapur */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle>Input Pemakaian Dapur</CardTitle>
            <CardDescription>
              Sistem otomatis menolak jumlah yang melebihi sisa stok potongan
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* Live Stock Availability for Selected Cut */}
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-black/[0.05] bg-[#F8F7F4] px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]',
                    selectedBalance?.isBelowMin
                      ? 'bg-[#DC2626]/[0.11] text-[#DC2626]'
                      : 'bg-[#16A34A]/[0.11] text-[#15803D]'
                  )}
                >
                  <Package className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#1D1D1F]">
                    Sisa {selectedBalance?.name || 'Stok'}
                  </p>
                  <p className="text-[11px] text-[#6E6E73] tabular-nums">
                    Batas minimum: {selectedBalance?.minStock ?? 0} potong
                  </p>
                </div>
              </div>
              <Badge
                variant={selectedBalance?.isBelowMin ? 'danger' : 'success'}
                className="shrink-0 px-3 py-1 text-xs tabular-nums"
              >
                {availableForCut} potong
              </Badge>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="stock-out-date">Tanggal Pemakaian</Label>
                <Input
                  id="stock-out-date"
                  type="date"
                  max={today}
                  value={usageDate}
                  error={Boolean(dateError)}
                  onChange={(e) => {
                    setUsageDate(e.target.value);
                    setDateError('');
                  }}
                />
                {dateError && <p className="mt-1.5 text-xs text-[#DC2626]">{dateError}</p>}
              </div>

              <div>
                <Label htmlFor="stock-out-item">Potongan Ayam</Label>
                <Select
                  id="stock-out-item"
                  value={selectedItemId}
                  onChange={(e) => {
                    setSelectedItemId(e.target.value);
                    setQtyTouched(false);
                  }}
                  wrapperClassName="w-full"
                  className="h-11 bg-[#FAF9F6]"
                >
                  {itemBalances.map((cut) => (
                    <option key={cut.itemId} value={String(cut.itemId)}>
                      {cut.name} (sisa {cut.balance} potong)
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <span
                  id="shift-group-label"
                  className="mb-1.5 block text-[13px] font-medium text-[#3F3F46]"
                >
                  Shift Dapur
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="shift-group-label"
                  className="grid grid-cols-2 gap-1 rounded-full bg-[#F2F1EC] p-1"
                >
                  {SHIFT_OPTIONS.map((shift) => {
                    const active = selectedShift === shift.id;
                    return (
                      <button
                        key={shift.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedShift(shift.id)}
                        className={cn(
                          'rounded-full px-3 py-2 text-xs font-semibold transition-all sm:text-[13px]',
                          active
                            ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(28,25,23,0.08)]'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        )}
                      >
                        {shift.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label htmlFor="stock-out-qty">Jumlah Ayam Keluar</Label>
                <InputWithSuffix
                  id="stock-out-qty"
                  type="text"
                  inputMode="numeric"
                  suffix="potong"
                  placeholder="Masukkan jumlah"
                  value={quantity}
                  error={Boolean(qtyError)}
                  aria-describedby={qtyError ? 'stock-out-qty-error' : undefined}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    setQuantity(digits);
                  }}
                  onBlur={() => setQtyTouched(true)}
                />
                {qtyError && (
                  <p
                    id="stock-out-qty-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#DC2626]"
                  >
                    <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    <span>{qtyError}</span>
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="stock-out-note">Catatan (opsional)</Label>
                <Textarea
                  id="stock-out-note"
                  placeholder="Contoh: Pesanan katering kampus"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting || exceedsStock}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Stok Keluar'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right Card: Riwayat Stok Keluar (tinggi identik dengan kartu kiri di desktop) */}
        <div className="lg:relative lg:col-span-7">
          <Card className="flex flex-col lg:absolute lg:inset-0">
            <div className="flex shrink-0 flex-col gap-3.5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h2
                id="stock-out-history-title"
                className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]"
              >
                Riwayat Stok Keluar
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73]">
                {filteredHistory.length} catatan pemakaian tercatat
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter shift stok keluar"
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="h-9 rounded-full text-xs font-semibold"
                wrapperClassName="flex-1 sm:flex-none sm:min-w-[140px]"
              >
                <option value="all">Semua Shift</option>
                {SHIFT_OPTIONS.map((shift) => (
                  <option key={shift.id} value={String(shift.id)}>
                    {shift.label}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter tanggal stok keluar"
                icon={Calendar}
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-9 rounded-full text-xs font-semibold"
                wrapperClassName="flex-1 sm:flex-none sm:min-w-[152px]"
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

          <CardContent className="flex min-h-0 flex-1 flex-col pt-0">
            {filteredHistory.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.10] bg-[#FAF9F6] py-10 text-center">
                <p className="text-sm font-semibold text-[#1D1D1F]">Belum ada catatan stok keluar</p>
                <p className="mt-1 text-xs text-[#6E6E73]">
                  Sesuaikan filter atau catat pemakaian dapur baru di formulir samping.
                </p>
              </div>
            ) : (
              <ResponsiveTable
                ariaLabelledBy="stock-out-history-title"
                maxHeightClass="max-h-[420px] lg:max-h-none lg:flex-1 lg:min-h-0"
              >
                <TableHeader>
                  <tr>
                    <TableHead>Tanggal & Waktu</TableHead>
                    <TableHead>Potongan</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>Keluar</TableHead>
                    <TableHead>Catatan</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell
                        dataLabel="Tanggal & Waktu"
                        className="whitespace-nowrap tabular-nums"
                      >
                        <div className="font-semibold text-[#1D1D1F]">
                          {formatSlashDateId(item.usageDate)}
                        </div>
                        <div className="text-xs text-[#6E6E73]">{item.time}</div>
                      </TableCell>
                      <TableCell
                        dataLabel="Potongan"
                        className="whitespace-nowrap font-medium text-[#1D1D1F]"
                      >
                        {item.itemName}
                      </TableCell>
                      <TableCell dataLabel="Shift">
                        {item.shift === 1 ? (
                          <Badge variant="info">{item.shiftLabel}</Badge>
                        ) : (
                          <Badge variant="warning">{item.shiftLabel}</Badge>
                        )}
                      </TableCell>
                      <TableCell
                        dataLabel="Keluar"
                        className="whitespace-nowrap font-semibold tabular-nums"
                      >
                        −{item.quantity} potong
                      </TableCell>
                      <TableCell dataLabel="Catatan" className="text-[#52525B]">
                        {item.note}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </ResponsiveTable>
            )}
          </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
