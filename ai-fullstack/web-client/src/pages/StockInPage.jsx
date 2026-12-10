import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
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

  const createEmptyLine = (itemId) => ({
    rowKey: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    itemId: String(itemId || items[0]?.id || 1),
    quantity: '',
    totalPriceDisplay: '',
  });

  const [entryDate, setEntryDate] = useState(today);
  const [lineItems, setLineItems] = useState(() => [
    {
      rowKey: 'row-initial',
      itemId: String(items[0]?.id || 1),
      quantity: '',
      totalPriceDisplay: '',
    },
  ]);
  const [noteOrSupplier, setNoteOrSupplier] = useState('');
  const [source, setSource] = useState('manual');
  const [fieldErrors, setFieldErrors] = useState({});

  const draftTotals = useMemo(() => {
    const totalQty = lineItems.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    const totalPrice = lineItems.reduce(
      (sum, row) => sum + parseRupiahInput(row.totalPriceDisplay),
      0
    );
    return { totalQty, totalPrice };
  }, [lineItems]);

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

      const draftRows =
        Array.isArray(draft.items) && draft.items.length > 0
          ? draft.items.map((row, idx) => ({
              rowKey: `scan-${Date.now()}-${idx}-${row.itemId}`,
              itemId: String(row.itemId || items[0]?.id || 1),
              quantity: row.quantity ? String(row.quantity) : '',
              totalPriceDisplay:
                row.totalPrice > 0 ? `Rp ${formatThousandsId(Math.round(row.totalPrice))}` : '',
            }))
          : [
              {
                rowKey: `scan-${Date.now()}-0`,
                itemId: String(draft.itemId || items[0]?.id || 1),
                quantity: draft.quantity ? String(draft.quantity) : '',
                totalPriceDisplay:
                  draft.totalPrice > 0
                    ? `Rp ${formatThousandsId(Math.round(draft.totalPrice))}`
                    : '',
              },
            ];

      setLineItems(draftRows);
      if (draft.supplierName) {
        setNoteOrSupplier(draft.supplierName);
      }
      setFieldErrors({});
      const firstWarning = Array.isArray(draft.warnings) ? draft.warnings[0] : null;
      const scannedCount = draftRows.length;
      showToast({
        title: firstWarning ? 'Nota dipindai dengan catatan' : 'Nota berhasil dipindai',
        description:
          firstWarning ||
          `${scannedCount} potongan ayam otomatis mengisi formulir. Periksa kembali sebelum menyimpan.`,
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

  const updateLineItem = (rowKey, patch) => {
    setLineItems((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, ...patch } : row))
    );
  };

  const handleRowPriceChange = (rowKey, value) => {
    const digits = value.replace(/[^\d]/g, '');
    const formatted = digits ? `Rp ${formatThousandsId(digits)}` : '';
    updateLineItem(rowKey, { totalPriceDisplay: formatted });
    setFieldErrors((prev) => ({ ...prev, [`price_${rowKey}`]: undefined }));
  };

  const handleAddLine = () => {
    const usedIds = new Set(lineItems.map((row) => row.itemId));
    const nextItem = items.find((it) => !usedIds.has(String(it.id))) || items[0];
    setLineItems((prev) => [...prev, createEmptyLine(nextItem?.id)]);
    setFieldErrors((prev) => ({ ...prev, duplicateItem: undefined }));
  };

  const handleRemoveLine = (rowKey) => {
    setLineItems((prev) => (prev.length <= 1 ? prev : prev.filter((row) => row.rowKey !== rowKey)));
    setFieldErrors((prev) => ({ ...prev, duplicateItem: undefined }));
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setEntryDate(today);
    setLineItems([createEmptyLine(items[0]?.id)]);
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

    const seenItemIds = new Set();
    lineItems.forEach((row) => {
      if (seenItemIds.has(row.itemId)) {
        errors.duplicateItem =
          'Terdapat potongan ayam yang sama di lebih dari satu baris. Gabungkan jumlahnya dalam 1 baris.';
      }
      seenItemIds.add(row.itemId);

      const qtyNum = Number(row.quantity);
      if (!row.quantity || !Number.isInteger(qtyNum) || qtyNum < 1) {
        errors[`qty_${row.rowKey}`] = 'Jumlah harus bilangan bulat minimal 1.';
      }

      const priceNum = parseRupiahInput(row.totalPriceDisplay);
      if (Number.isNaN(priceNum) || priceNum < 0) {
        errors[`price_${row.rowKey}`] = 'Total harga tidak boleh negatif.';
      }
    });

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const payloadItems = lineItems.map((row) => {
      const matchedItem = items.find((i) => String(i.id) === row.itemId) || items[0];
      return {
        itemId: matchedItem.id,
        itemName: matchedItem.name,
        quantity: Number(row.quantity),
        totalPrice: parseRupiahInput(row.totalPriceDisplay),
      };
    });

    const totalQty = payloadItems.reduce((sum, it) => sum + it.quantity, 0);
    const totalPrice = payloadItems.reduce((sum, it) => sum + it.totalPrice, 0);

    try {
      await submitStockIn({
        entryDate,
        items: payloadItems,
        supplierName: noteOrSupplier.trim(),
        note: noteOrSupplier.trim(),
        source,
        aiLogId,
      });

      const summaryDesc =
        payloadItems.length === 1
          ? `+${totalQty} potong ${payloadItems[0].itemName} (${formatRupiah(totalPrice)}) berhasil ditambahkan.`
          : `+${totalQty} potong dari ${payloadItems.length} potongan (${formatRupiah(totalPrice)}) berhasil ditambahkan.`;

      showToast({
        title: 'Stok masuk tersimpan',
        description: summaryDesc,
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

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#3F3F46]">
                    Rincian Potongan Ayam ({lineItems.length})
                  </span>
                  {lineItems.length < items.length && (
                    <button
                      type="button"
                      onClick={handleAddLine}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EA580C]/[0.10] px-2.5 py-1 text-[11.5px] font-semibold text-[#C2410C] transition-colors hover:bg-[#EA580C]/[0.16]"
                    >
                      <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                      Tambah Potongan
                    </button>
                  )}
                </div>

                {fieldErrors.duplicateItem && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {fieldErrors.duplicateItem}
                  </p>
                )}

                <div className="space-y-3">
                  {lineItems.map((row, idx) => (
                    <div
                      key={row.rowKey}
                      className={cn(
                        'space-y-3',
                        lineItems.length > 1 &&
                          'rounded-2xl border border-black/[0.06] bg-[#FAF9F6]/80 p-3.5'
                      )}
                    >
                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <Label htmlFor={`stock-in-item-${row.rowKey}`}>
                            {lineItems.length > 1 ? `Potongan #${idx + 1}` : 'Potongan Ayam'}
                          </Label>
                          <Select
                            id={`stock-in-item-${row.rowKey}`}
                            value={row.itemId}
                            onChange={(e) => {
                              updateLineItem(row.rowKey, { itemId: e.target.value });
                              setFieldErrors((prev) => ({ ...prev, duplicateItem: undefined }));
                            }}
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

                        {lineItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(row.rowKey)}
                            aria-label={`Hapus baris potongan ${idx + 1}`}
                            className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-[#6E6E73] transition-colors hover:border-[#DC2626]/30 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <Label htmlFor={`stock-in-qty-${row.rowKey}`}>Jumlah</Label>
                          <InputWithSuffix
                            id={`stock-in-qty-${row.rowKey}`}
                            type="text"
                            inputMode="numeric"
                            suffix="potong"
                            placeholder="Contoh: 40"
                            value={row.quantity}
                            error={Boolean(fieldErrors[`qty_${row.rowKey}`])}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^\d]/g, '');
                              updateLineItem(row.rowKey, { quantity: val });
                              setFieldErrors((prev) => ({
                                ...prev,
                                [`qty_${row.rowKey}`]: undefined,
                              }));
                            }}
                          />
                          {fieldErrors[`qty_${row.rowKey}`] && (
                            <p className="mt-1 text-xs text-[#DC2626]">
                              {fieldErrors[`qty_${row.rowKey}`]}
                            </p>
                          )}
                        </div>

                        <div>
                          <Label htmlFor={`stock-in-price-${row.rowKey}`}>Total Harga</Label>
                          <Input
                            id={`stock-in-price-${row.rowKey}`}
                            type="text"
                            inputMode="numeric"
                            placeholder="Rp 154.889"
                            value={row.totalPriceDisplay}
                            error={Boolean(fieldErrors[`price_${row.rowKey}`])}
                            className="tabular-nums font-semibold"
                            onChange={(e) => handleRowPriceChange(row.rowKey, e.target.value)}
                          />
                          {fieldErrors[`price_${row.rowKey}`] && (
                            <p className="mt-1 text-xs text-[#DC2626]">
                              {fieldErrors[`price_${row.rowKey}`]}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {lineItems.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EA580C]/15 bg-[#FFF7ED]/70 px-4 py-2.5 text-xs font-semibold tabular-nums">
                    <span className="text-[#9A3412]">
                      Total Draf ({lineItems.length} potongan)
                    </span>
                    <span className="text-[#1D1D1F]">
                      +{draftTotals.totalQty} potong • {formatRupiah(draftTotals.totalPrice)}
                    </span>
                  </div>
                )}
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
