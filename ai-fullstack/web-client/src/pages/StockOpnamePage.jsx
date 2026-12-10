import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Loader2,
  Scale,
} from 'lucide-react';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatSignedPotong, formatSlashDateId, isFutureDateWib } from '@/lib/format';
import { cn } from '@/lib/utils';

export function StockOpnamePage() {
  const { today, currentStock, opnameList, addOpname } = useStockStore();
  const { showToast } = useToast();

  // Mulai kosong agar tidak memunculkan alarm palsu sebelum koordinator menghitung fisik
  const [opnameDate, setOpnameDate] = useState(today);
  const [physicalInput, setPhysicalInput] = useState('');
  const [note, setNote] = useState('');
  const [physicalError, setPhysicalError] = useState('');
  const [dateError, setDateError] = useState('');

  const { execute: submitOpname, isLoading: isSubmitting } = useAsyncAction(addOpname);

  const hasValidNumber = physicalInput !== '' && /^\d+$/.test(physicalInput);
  const physicalNumber = hasValidNumber ? Number(physicalInput) : null;
  const difference = physicalNumber !== null ? physicalNumber - currentStock : null;

  const statusMeta = useMemo(() => {
    if (difference === null) {
      return {
        surface: 'bg-[#F8F7F4] border-black/[0.06]',
        iconBg: 'bg-black/[0.06] text-[#6E6E73]',
        valueColor: 'text-[#86868B]',
        badgeVariant: 'neutral',
        badgeText: 'Menunggu input',
        caption: 'Isi hasil hitung fisik di tengah untuk melihat selisih',
        Icon: Scale,
      };
    }
    if (difference === 0) {
      return {
        surface: 'bg-gradient-to-br from-[#F0FDF4] to-white border-[#16A34A]/20',
        iconBg: 'bg-[#16A34A]/[0.12] text-[#15803D]',
        valueColor: 'text-[#15803D]',
        badgeVariant: 'success',
        badgeText: 'Balance',
        caption: 'Sesuai catatan sistem',
        Icon: CheckCircle2,
      };
    }
    if (difference < 0) {
      return {
        surface: 'bg-gradient-to-br from-[#FEF2F2] to-white border-[#DC2626]/20',
        iconBg: 'bg-[#DC2626]/[0.11] text-[#DC2626]',
        valueColor: 'text-[#DC2626]',
        badgeVariant: 'danger',
        badgeText: 'Tidak Balance',
        caption: 'Fisik kurang dari sistem',
        Icon: AlertTriangle,
      };
    }
    return {
      surface: 'bg-gradient-to-br from-[#FFFBEB] to-white border-[#F59E0B]/25',
      iconBg: 'bg-[#F59E0B]/[0.15] text-[#B45309]',
      valueColor: 'text-[#B45309]',
      badgeVariant: 'warning',
      badgeText: 'Tidak Balance',
      caption: 'Fisik lebih dari sistem',
      Icon: AlertTriangle,
    };
  }, [difference]);

  const StatusIcon = statusMeta.Icon;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPhysicalError('');
    setDateError('');

    if (!opnameDate) {
      setDateError('Tanggal opname wajib diisi.');
      return;
    }
    if (isFutureDateWib(opnameDate)) {
      setDateError('Tanggal opname tidak boleh melebihi hari ini.');
      return;
    }
    if (!hasValidNumber || physicalNumber < 0) {
      setPhysicalError('Hasil hitung fisik wajib diisi bilangan bulat 0 atau lebih.');
      return;
    }

    try {
      await submitOpname({
        opnameDate,
        physicalStock: physicalNumber,
        note,
      });

      showToast({
        title: 'Hasil opname tersimpan',
        description:
          difference === 0
            ? 'Stok fisik sesuai dengan catatan sistem (Balance).'
            : `Tercatat selisih ${formatSignedPotong(difference)}. Stok sistem tidak diubah otomatis.`,
        variant: 'success',
      });
      setPhysicalInput('');
      setNote('');
    } catch (err) {
      showToast({
        title: 'Gagal menyimpan opname',
        description: err?.message || 'Silakan periksa input dan coba lagi.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={ClipboardCheck}
        tone="amber"
        eyebrow="Audit Fisik Harian"
        title="Stock Opname"
        subtitle="Cocokkan hasil hitung fisik ayam di dapur dengan catatan sistem di hari yang sama."
      />

      {/* Top Card: Pengecekan Stok Fisik */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0 pb-4">
          <div>
            <CardTitle>Pengecekan Stok Fisik</CardTitle>
            <CardDescription className="mt-0.5">
              Opname mencatat selisih secara transparan tanpa mengubah sisa stok sistem otomatis
            </CardDescription>
          </div>

          <div className="w-full sm:w-48">
            <label htmlFor="opname-date" className="visually-hidden">
              Tanggal Opname
            </label>
            <Input
              id="opname-date"
              type="date"
              max={today}
              value={opnameDate}
              error={Boolean(dateError)}
              onChange={(e) => {
                setOpnameDate(e.target.value);
                setDateError('');
              }}
              className="h-9 rounded-full text-xs font-semibold"
            />
            {dateError && <p className="mt-1 text-xs text-[#DC2626]">{dateError}</p>}
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Box 1: Sisa Stok Sistem */}
              <div className="flex min-h-[168px] flex-col justify-between rounded-[20px] border border-black/[0.06] bg-[#F8F7F4] p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium text-[#6E6E73]">Sisa Stok Sistem</p>
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white text-[#52525B] shadow-xs ring-1 ring-black/[0.05]"
                    >
                      <Database className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-3 text-[34px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] tabular-nums">
                    {currentStock}{' '}
                    <span className="text-[17px] font-semibold text-[#6E6E73]">potong</span>
                  </p>
                </div>
                <p className="mt-4 text-xs text-[#6E6E73]">Dihitung otomatis sistem</p>
              </div>

              {/* Box 2: Hasil Hitung Fisik (Focal Editable Card) */}
              <div
                className={cn(
                  'flex min-h-[168px] flex-col justify-between rounded-[20px] border-[1.5px] bg-white p-5 transition-all',
                  physicalError
                    ? 'border-[#EF4444] shadow-[0_0_0_4px_rgba(239,68,68,0.10)]'
                    : 'border-[#EA580C] shadow-[0_6px_20px_-8px_rgba(234,88,12,0.28)] focus-within:ring-4 focus-within:ring-[#EA580C]/15'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="opname-physical-stock"
                      className="block text-[13px] font-semibold text-[#C2410C]"
                    >
                      Hasil Hitung Fisik
                    </label>
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#EA580C]/[0.11] text-[#EA580C]"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <input
                      id="opname-physical-stock"
                      type="text"
                      inputMode="numeric"
                      aria-invalid={Boolean(physicalError)}
                      placeholder="0"
                      value={physicalInput}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '');
                        setPhysicalInput(digits);
                        setPhysicalError('');
                      }}
                      className="w-28 bg-transparent text-[34px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] placeholder:text-[#D4D4D8] focus:outline-none tabular-nums"
                    />
                    <span className="text-[15px] font-semibold text-[#6E6E73]">potong</span>
                  </div>
                </div>
                <p
                  className={cn(
                    'mt-4 text-xs',
                    physicalError ? 'font-medium text-[#DC2626]' : 'text-[#6E6E73]'
                  )}
                >
                  {physicalError || 'Wajib diisi angka fisik nyata'}
                </p>
              </div>

              {/* Box 3: Selisih & Status */}
              <div
                className={cn(
                  'flex min-h-[168px] flex-col justify-between rounded-[20px] border p-5 transition-all',
                  statusMeta.surface
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium text-[#52525B]">Selisih & Status</p>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-[10px]',
                        statusMeta.iconBg
                      )}
                    >
                      <StatusIcon className="h-4 w-4" />
                    </span>
                  </div>

                  <p
                    className={cn(
                      'mt-2.5 text-[34px] font-bold leading-tight tracking-[-0.03em] tabular-nums',
                      statusMeta.valueColor
                    )}
                  >
                    {difference === null ? '—' : formatSignedPotong(difference)}
                  </p>
                  <div className="mt-2">
                    <Badge variant={statusMeta.badgeVariant}>{statusMeta.badgeText}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-xs font-medium text-[#6E6E73]">{statusMeta.caption}</p>
              </div>
            </div>

            {/* Note & Save Action Row */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="opname-note">Catatan Selisih (Opsional)</Label>
                <Input
                  id="opname-note"
                  type="text"
                  placeholder="Contoh: 2 potong rusak saat penyimpanan"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full sm:w-auto sm:min-w-[210px]"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Hasil Opname'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Bottom Card: Riwayat Stock Opname */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle id="opname-history-title">Riwayat Stock Opname</CardTitle>
        </CardHeader>

        <CardContent>
          {opnameList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.10] bg-[#FAF9F6] py-10 text-center">
              <p className="text-sm font-semibold text-[#1D1D1F]">Belum ada catatan stock opname</p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Isi hasil hitung fisik ayam di atas lalu simpan untuk mencatat audit harian.
              </p>
            </div>
          ) : (
            <ResponsiveTable ariaLabelledBy="opname-history-title" maxHeightClass="max-h-[340px]">
              <TableHeader>
                <tr>
                  <TableHead>Tanggal & Waktu</TableHead>
                  <TableHead>Stok Sistem</TableHead>
                  <TableHead>Stok Fisik</TableHead>
                  <TableHead>Selisih</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Catatan</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {opnameList.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell
                      dataLabel="Tanggal & Waktu"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {formatSlashDateId(entry.opnameDate)} • {entry.time}
                    </TableCell>
                    <TableCell
                      dataLabel="Stok Sistem"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {entry.systemStock} potong
                    </TableCell>
                    <TableCell
                      dataLabel="Stok Fisik"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {entry.physicalStock} potong
                    </TableCell>
                    <TableCell
                      dataLabel="Selisih"
                      className={cn(
                        'whitespace-nowrap font-semibold tabular-nums',
                        entry.difference < 0
                          ? 'text-[#DC2626]'
                          : entry.difference > 0
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]'
                      )}
                    >
                      {formatSignedPotong(entry.difference)}
                    </TableCell>
                    <TableCell dataLabel="Status">
                      {entry.status === 'balance' ? (
                        <Badge variant="success">Balance</Badge>
                      ) : (
                        <Badge variant="danger">Tidak Balance</Badge>
                      )}
                    </TableCell>
                    <TableCell dataLabel="Catatan" className="text-[#52525B]">
                      {entry.note}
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
