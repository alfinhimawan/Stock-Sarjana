import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { ALLOWED_RECEIPT_TYPES, MAX_RECEIPT_SIZE_BYTES } from '@/api/receipt.api';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, InputWithSuffix, Label } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  ResponsiveTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatRupiah,
  formatSlashDateId,
  formatThousandsId,
  isFutureDateWib,
  parseRupiahInput,
} from '@/lib/format';
import { cn } from '@/lib/utils';

export function StockInPage() {
  const { today, items, stockInList, addStockIn, scanReceiptFile } = useStockStore();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  // Mulai bersih dalam status 'idle' (tidak menampilkan nota palsu sebelum pengguna mengunggah)
  const [isDragging, setIsDragging] = useState(false);
  const [scanStatus, setScanStatus] = useState('idle'); // 'idle' | 'scanning' | 'success' | 'error'
  const [scannedFileName, setScannedFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [scanError, setScanError] = useState('');
  const [aiLogId, setAiLogId] = useState(null);

  const [entryDate, setEntryDate] = useState(today);
  const [selectedItemId, setSelectedItemId] = useState(String(items[0]?.id || 1));
  const [quantity, setQuantity] = useState('');
  const [totalPriceDisplay, setTotalPriceDisplay] = useState('');
  const [noteOrSupplier, setNoteOrSupplier] = useState('');
  const [source, setSource] = useState('manual');
  const [fieldErrors, setFieldErrors] = useState({});

  const { execute: runScan, isLoading: isScanning } = useAsyncAction(scanReceiptFile);
  const { execute: submitStockIn, isLoading: isSubmitting } = useAsyncAction(addStockIn);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelected = async (file) => {
    if (!file) return;
    setScanError('');

    if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
      setScanStatus('error');
      setScanError('Format file tidak didukung. Gunakan foto JPG, PNG, atau WebP.');
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      setScanStatus('error');
      setScanError('Ukuran foto melebihi batas 5 MB. Kompres foto atau isi formulir manual.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setScanStatus('scanning');
    setScannedFileName(file.name);

    try {
      const draft = await runScan(file);
      if (!draft) return;

      setScanStatus('success');
      setAiLogId(draft.aiLogId || null);
      setSource('scan_nota');
      setEntryDate(draft.receiptDate || today);
      setSelectedItemId(String(draft.itemId || items[0]?.id || 1));
      setQuantity(String(draft.quantity || ''));
      setTotalPriceDisplay(draft.totalPrice ? `Rp ${formatThousandsId(draft.totalPrice)}` : '');
      if (draft.supplierName) {
        setNoteOrSupplier(draft.supplierName);
      }
      setFieldErrors({});
      const firstWarning = Array.isArray(draft.warnings) ? draft.warnings[0] : null;
      showToast({
        title: firstWarning ? 'Nota dipindai dengan catatan' : 'Nota berhasil dipindai',
        description:
          firstWarning || 'Periksa kembali draf formulir di samping sebelum menyimpan.',
        variant: firstWarning ? 'info' : 'success',
      });
    } catch (err) {
      setScanStatus('error');
      setScanError(
        err?.message || 'Nota tidak dapat dibaca. Silakan isi formulir stok masuk secara manual.'
      );
      setSource('manual');
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  };

  const handlePriceChange = (value) => {
    const digits = value.replace(/[^\d]/g, '');
    if (!digits) {
      setTotalPriceDisplay('');
      return;
    }
    setTotalPriceDisplay(`Rp ${formatThousandsId(digits)}`);
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setEntryDate(today);
    setSelectedItemId(String(items[0]?.id || 1));
    setQuantity('');
    setTotalPriceDisplay('');
    setNoteOrSupplier('');
    setSource('manual');
    setAiLogId(null);
    setScanStatus('idle');
    setScannedFileName('');
    setScanError('');
    setFieldErrors({});
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!entryDate) {
      errors.entryDate = 'Tanggal pembelian wajib diisi.';
    } else if (isFutureDateWib(entryDate)) {
      errors.entryDate = 'Tanggal pembelian tidak boleh melebihi hari ini.';
    }

    const qtyNum = Number(quantity);
    if (!quantity || !Number.isInteger(qtyNum) || qtyNum < 1) {
      errors.quantity = 'Jumlah harus berupa bilangan bulat lebih dari 0.';
    }

    const priceNum = parseRupiahInput(totalPriceDisplay);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      errors.totalPrice = 'Total harga tidak boleh negatif.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const matchedItem = items.find((i) => String(i.id) === selectedItemId) || items[0];
    const parsedPrice = parseRupiahInput(totalPriceDisplay);

    try {
      await submitStockIn({
        entryDate,
        itemId: matchedItem.id,
        itemName: matchedItem.name,
        quantity: Number(quantity),
        totalPrice: parsedPrice,
        supplierName: noteOrSupplier.trim(),
        note: noteOrSupplier.trim(),
        source,
        aiLogId,
      });

      showToast({
        title: 'Stok masuk tersimpan',
        description: `+${quantity} potong ${matchedItem.name} (${formatRupiah(parsedPrice)}) berhasil ditambahkan.`,
        variant: 'success',
      });
      handleReset();
    } catch (err) {
      showToast({
        title: 'Gagal menyimpan stok masuk',
        description: err?.message || 'Periksa kembali isian formulir.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={Download}
        tone="success"
        eyebrow="Penerimaan Bahan Baku"
        title="Catat Stok Masuk"
        subtitle="Catat ayam masuk dari pemasok lewat scan nota AI atau input manual."
      />

      {/* Top 2-column grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left Card: Scan Nota Pembelian */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>Scan Nota Pembelian</CardTitle>
              <CardDescription className="mt-0.5">
                Opsional — percepat pengisian formulir dari foto nota
              </CardDescription>
            </div>
            <Badge variant="brand">
              <Sparkles aria-hidden="true" className="h-3 w-3" />
              Gemini AI
            </Badge>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="visually-hidden"
              aria-label="Pilih foto nota pembelian"
            />

            {/* Tactile Apple Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-all',
                isDragging
                  ? 'border-[#EA580C] bg-[#EA580C]/[0.05]'
                  : 'border-black/[0.10] bg-[#FAF9F6] hover:border-[#EA580C]/40'
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#EA580C] shadow-card ring-1 ring-black/[0.06]"
              >
                <Camera className="h-5 w-5 stroke-[1.9]" />
              </span>
              <p className="mt-3.5 text-sm font-semibold text-[#1D1D1F]">
                Unggah atau tarik foto nota
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#6E6E73]">
                Format JPG, PNG, atau WebP maks 5 MB. Item non-ayam diabaikan otomatis.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
              >
                {isScanning ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    Memindai...
                  </>
                ) : (
                  'Pilih Foto Nota'
                )}
              </Button>
            </div>

            {scanStatus === 'scanning' && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 rounded-2xl border border-[#EA580C]/20 bg-[#FFF7ED] p-4 text-sm font-medium text-[#C2410C]"
              >
                <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" />
                <span>Membaca foto nota dengan AI. Mohon tunggu sebentar...</span>
              </div>
            )}

            {scanStatus === 'error' && scanError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#DC2626]/20 bg-[#FEF2F2] p-4 text-xs text-[#B91C1C]"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Scan Nota Gagal</p>
                  <p className="mt-0.5 leading-relaxed">{scanError}</p>
                </div>
              </div>
            )}

            {scanStatus === 'success' && scannedFileName && (
              <div className="rounded-2xl border border-[#16A34A]/20 bg-[#F0FDF4]/85 p-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#16A34A]/[0.14] text-[#15803D]"
                  >
                    <CheckCircle2 className="h-4 w-4 stroke-[2.2]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#14532D]">
                      Nota Berhasil Dibaca
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#166534]/90">
                      Draf hasil scan sudah mengisi formulir di samping. Harap periksa ulang
                      sebelum menyimpan.
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-[#16A34A]/15 bg-white/90 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-[#15803D]">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Pratinjau foto nota"
                        className="h-7 w-7 shrink-0 rounded-md object-cover ring-1 ring-black/10"
                      />
                    ) : (
                      <FileText aria-hidden="true" className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{scannedFileName}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 px-3 text-xs"
                  >
                    Ganti
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Card: Formulir Stok Masuk */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Formulir Stok Masuk</CardTitle>
            <CardDescription>
              Konfirmasi potongan ayam, jumlah masuk, dan total nilai pembelian
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="stock-in-date">Tanggal Pembelian</Label>
                <Input
                  id="stock-in-date"
                  type="date"
                  max={today}
                  value={entryDate}
                  error={Boolean(fieldErrors.entryDate)}
                  aria-describedby="stock-in-date-hint"
                  onChange={(e) => {
                    setEntryDate(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, entryDate: undefined }));
                  }}
                />
                <p
                  id="stock-in-date-hint"
                  className={cn(
                    'mt-1.5 text-xs',
                    fieldErrors.entryDate ? 'text-[#DC2626]' : 'text-[#6E6E73]'
                  )}
                >
                  {fieldErrors.entryDate || 'Tidak boleh tanggal masa depan'}
                </p>
              </div>

              <div>
                <Label htmlFor="stock-in-item">Potongan Ayam</Label>
                <Select
                  id="stock-in-item"
                  value={selectedItemId}
                  onChange={(e) => setSelectedItemId(e.target.value)}
                  wrapperClassName="w-full"
                  className="h-11 bg-[#FAF9F6]"
                >
                  {items.map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="stock-in-qty">Jumlah</Label>
                  <InputWithSuffix
                    id="stock-in-qty"
                    type="text"
                    inputMode="numeric"
                    suffix="potong"
                    placeholder="Contoh: 50"
                    value={quantity}
                    error={Boolean(fieldErrors.quantity)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^\d]/g, '');
                      setQuantity(val);
                      setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
                    }}
                  />
                  {fieldErrors.quantity && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.quantity}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="stock-in-price">Total Harga</Label>
                  <Input
                    id="stock-in-price"
                    type="text"
                    inputMode="numeric"
                    placeholder="Rp 750.000"
                    value={totalPriceDisplay}
                    error={Boolean(fieldErrors.totalPrice)}
                    className="tabular-nums font-semibold"
                    onChange={(e) => {
                      handlePriceChange(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, totalPrice: undefined }));
                    }}
                  />
                  {fieldErrors.totalPrice && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.totalPrice}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="stock-in-note">Catatan/Pemasok (opsional)</Label>
                <Input
                  id="stock-in-note"
                  type="text"
                  placeholder="Tambahkan catatan atau nama pemasok"
                  value={noteOrSupplier}
                  onChange={(e) => setNoteOrSupplier(e.target.value)}
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={handleReset} disabled={isSubmitting}>
                  Reset
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    'Konfirmasi & Simpan Stok Masuk'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Card: Riwayat Stok Masuk */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle id="stock-in-history-title">Riwayat Stok Masuk</CardTitle>
        </CardHeader>

        <CardContent>
          {stockInList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.10] bg-[#FAF9F6] py-10 text-center">
              <p className="text-sm font-semibold text-[#1D1D1F]">Belum ada catatan stok masuk</p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Catat pembelian ayam melalui scan nota AI atau formulir stok masuk di atas.
              </p>
            </div>
          ) : (
            <ResponsiveTable ariaLabelledBy="stock-in-history-title" maxHeightClass="max-h-[360px]">
              <TableHeader>
                <tr>
                  <TableHead>Tanggal & Waktu</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead>Potongan</TableHead>
                  <TableHead>Jumlah</TableHead>
                  <TableHead>Total Harga</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {stockInList.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell
                      dataLabel="Tanggal & Waktu"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {formatSlashDateId(entry.entryDate)} • {entry.time}
                    </TableCell>
                    <TableCell dataLabel="Metode">
                      {entry.source === 'scan_nota' ? (
                        <Badge variant="brand">Scan Nota AI</Badge>
                      ) : (
                        <Badge variant="neutral">Manual</Badge>
                      )}
                    </TableCell>
                    <TableCell dataLabel="Potongan" className="whitespace-nowrap font-medium">
                      {entry.itemName}
                    </TableCell>
                    <TableCell
                      dataLabel="Jumlah"
                      className="whitespace-nowrap font-semibold text-[#15803D] tabular-nums"
                    >
                      +{entry.quantity} potong
                    </TableCell>
                    <TableCell
                      dataLabel="Total Harga"
                      className="whitespace-nowrap font-semibold tabular-nums"
                    >
                      {formatRupiah(entry.totalPrice)}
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
