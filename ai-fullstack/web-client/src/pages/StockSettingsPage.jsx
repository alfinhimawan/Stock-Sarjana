import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Info,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStockStore } from '@/context/StockStoreContext';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { PageHeader } from '@/components/layout/PageHeader';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function StockSettingsPage() {
  const { user } = useAuth();
  const {
    dataMode,
    openingStock,
    minStock,
    cumulativeIn,
    cumulativeOut,
    currentStock,
    isBelowMin,
    dsRecommendedMinStock,
    recommendation,
    updateStockSettings,
    resetStockSettings,
  } = useStockStore();
  const { showToast } = useToast();

  const [openingInput, setOpeningInput] = useState(String(openingStock));
  const [minStockInput, setMinStockInput] = useState(String(minStock));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setOpeningInput(String(openingStock));
    setMinStockInput(String(minStock));
  }, [openingStock, minStock]);

  const { execute: saveSettings, isLoading: isSaving } = useAsyncAction(updateStockSettings);
  const { execute: runReset, isLoading: isResetting } = useAsyncAction(resetStockSettings);

  // Simulasi dampak real-time menggunakan kumulatif masuk & keluar yang akurat
  const preview = useMemo(() => {
    const parsedOpening = openingInput === '' ? openingStock : Number(openingInput);
    const parsedMin = minStockInput === '' ? minStock : Number(minStockInput);
    const simBalance = parsedOpening + cumulativeIn - cumulativeOut;
    const simBelowMin = simBalance < parsedMin;
    const simRecommended = Math.max(
      0,
      Math.ceil(recommendation.predictedUsage + parsedMin - simBalance)
    );
    const hasUnsaved = parsedOpening !== openingStock || parsedMin !== minStock;

    return {
      simBalance,
      simBelowMin,
      simRecommended,
      hasUnsaved,
    };
  }, [
    openingInput,
    minStockInput,
    openingStock,
    minStock,
    cumulativeIn,
    cumulativeOut,
    recommendation.predictedUsage,
  ]);

  const stockRatioPct = useMemo(() => {
    if (minStock <= 0) return 100;
    return Math.min(100, Math.max(6, Math.round((currentStock / minStock) * 100)));
  }, [currentStock, minStock]);

  const stepValue = (currentStr, delta, setter, fieldKey) => {
    const currentNum = currentStr === '' ? 0 : Number(currentStr);
    const next = Math.max(0, currentNum + delta);
    setter(String(next));
    setErrors((prev) => ({ ...prev, [fieldKey]: undefined }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const nextErrors = {};

    const parsedOpening = Number(openingInput);
    const parsedMin = Number(minStockInput);

    if (openingInput === '' || !Number.isInteger(parsedOpening) || parsedOpening < 0) {
      nextErrors.openingStock = 'Stok awal harus bilangan bulat 0 atau lebih.';
    }
    if (minStockInput === '' || !Number.isInteger(parsedMin) || parsedMin < 0) {
      nextErrors.minStock = 'Batas stok minimum harus bilangan bulat 0 atau lebih.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await saveSettings({ openingStock: parsedOpening, minStock: parsedMin });
      showToast({
        title: 'Pengaturan stok disimpan',
        description: `Stok awal ${parsedOpening} potong dan batas minimum ${parsedMin} potong aktif.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal menyimpan pengaturan',
        description: err?.message || 'Silakan coba beberapa saat lagi.',
        variant: 'error',
      });
    }
  };

  const handleReset = async () => {
    setErrors({});
    try {
      await runReset();
      showToast({
        title: 'Pengaturan dikembalikan',
        description: `Batas stok minimum kembali ke rekomendasi Data Science (${dsRecommendedMinStock} potong).`,
        variant: 'info',
      });
    } catch (err) {
      showToast({
        title: 'Gagal mereset pengaturan',
        description: err?.message || 'Silakan coba lagi.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={SlidersHorizontal}
        tone="ink"
        eyebrow="Konfigurasi Sistem"
        title="Pengaturan Stok"
        subtitle="Kelola stok awal, batas peringatan minimum, dan profil unit usaha Ayam Geprek Sarjana."
        actions={preview.hasUnsaved ? <Badge variant="brand">Perubahan belum disimpan</Badge> : null}
      />

      {/* Balanced Apple Settings 2-column Bento Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Controls & Scope */}
        <div className="space-y-6 lg:col-span-7">
          {/* Card 1: Parameter Pengendalian Stok */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-4">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#EA580C]/[0.11] text-[#EA580C]"
                >
                  <SlidersHorizontal className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <CardTitle>Parameter Pengendalian Stok</CardTitle>
                  <CardDescription className="mt-0.5">
                    Sesuaikan angka dasar untuk kalkulasi sisa stok dan alarm minimum
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSave} noValidate className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Tile 1: Stok Awal Ayam */}
                  <div className="flex flex-col justify-between rounded-[18px] border border-black/[0.06] bg-[#F8F7F4] p-4">
                    <div>
                      <label
                        htmlFor="settings-opening-stock"
                        className="text-[13px] font-semibold text-[#1D1D1F]"
                      >
                        Stok Awal Ayam (Total)
                      </label>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#6E6E73]">
                        Dasar rumus sisa stok (Awal + Masuk − Keluar)
                      </p>
                    </div>

                    <div className="mt-4">
                      <div
                        className={cn(
                          'flex items-center gap-1.5 rounded-xl border bg-white p-1.5 shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all focus-within:ring-4 focus-within:ring-[#EA580C]/12',
                          errors.openingStock
                            ? 'border-[#EF4444]'
                            : 'border-black/[0.08] focus-within:border-[#EA580C]'
                        )}
                      >
                        <button
                          type="button"
                          aria-label="Kurangi stok awal"
                          onClick={() =>
                            stepValue(openingInput, -1, setOpeningInput, 'openingStock')
                          }
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F2EE] text-[#1D1D1F] transition-colors hover:bg-[#E7E5DE]"
                        >
                          <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>

                        <input
                          id="settings-opening-stock"
                          type="text"
                          inputMode="numeric"
                          aria-invalid={Boolean(errors.openingStock)}
                          value={openingInput}
                          onChange={(e) => {
                            setOpeningInput(e.target.value.replace(/[^\d]/g, ''));
                            setErrors((prev) => ({ ...prev, openingStock: undefined }));
                          }}
                          className="w-full min-w-0 bg-transparent text-center text-lg font-bold text-[#1D1D1F] focus:outline-none tabular-nums"
                        />

                        <span className="shrink-0 pr-1 text-xs font-medium text-[#6E6E73]">
                          ptg
                        </span>

                        <button
                          type="button"
                          aria-label="Tambah stok awal"
                          onClick={() =>
                            stepValue(openingInput, 1, setOpeningInput, 'openingStock')
                          }
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F2EE] text-[#1D1D1F] transition-colors hover:bg-[#E7E5DE]"
                        >
                          <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {errors.openingStock && (
                        <p className="mt-1.5 text-xs font-medium text-[#DC2626]">
                          {errors.openingStock}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Tile 2: Batas Stok Minimum (Safety Stock) */}
                  <div className="flex flex-col justify-between rounded-[18px] border border-black/[0.06] bg-[#F8F7F4] p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="settings-min-stock"
                          className="text-[13px] font-semibold text-[#1D1D1F]"
                        >
                          Batas Minimum Total
                        </label>
                        <Badge variant="warning" className="px-2 py-0.5 text-[10.5px]">
                          DS: {dsRecommendedMinStock} ptg
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#6E6E73]">
                        Safety stock pemicu alarm & rumus saran beli
                      </p>
                    </div>

                    <div className="mt-4">
                      <div
                        className={cn(
                          'flex items-center gap-1.5 rounded-xl border bg-white p-1.5 shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all focus-within:ring-4 focus-within:ring-[#EA580C]/12',
                          errors.minStock
                            ? 'border-[#EF4444]'
                            : 'border-black/[0.08] focus-within:border-[#EA580C]'
                        )}
                      >
                        <button
                          type="button"
                          aria-label="Kurangi batas stok minimum"
                          onClick={() => stepValue(minStockInput, -1, setMinStockInput, 'minStock')}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F2EE] text-[#1D1D1F] transition-colors hover:bg-[#E7E5DE]"
                        >
                          <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>

                        <input
                          id="settings-min-stock"
                          type="text"
                          inputMode="numeric"
                          aria-invalid={Boolean(errors.minStock)}
                          value={minStockInput}
                          onChange={(e) => {
                            setMinStockInput(e.target.value.replace(/[^\d]/g, ''));
                            setErrors((prev) => ({ ...prev, minStock: undefined }));
                          }}
                          className="w-full min-w-0 bg-transparent text-center text-lg font-bold text-[#1D1D1F] focus:outline-none tabular-nums"
                        />

                        <span className="shrink-0 pr-1 text-xs font-medium text-[#6E6E73]">
                          ptg
                        </span>

                        <button
                          type="button"
                          aria-label="Tambah batas stok minimum"
                          onClick={() => stepValue(minStockInput, 1, setMinStockInput, 'minStock')}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F2EE] text-[#1D1D1F] transition-colors hover:bg-[#E7E5DE]"
                        >
                          <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {errors.minStock && (
                        <p className="mt-1.5 text-xs font-medium text-[#DC2626]">
                          {errors.minStock}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Impact Simulation Bar */}
                <div className="rounded-[18px] border border-[#EA580C]/15 bg-gradient-to-r from-[#FFF7ED]/90 via-[#FFFBF5] to-white p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#C2410C]">
                    <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    <span>Pratinjau Dampak ke Dashboard & Rekomendasi Beli</span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl bg-white/95 px-3 py-2 ring-1 ring-black/[0.05]">
                      <p className="text-[11px] text-[#6E6E73]">Sisa Stok Sistem</p>
                      <p className="mt-0.5 text-sm font-bold text-[#1D1D1F] tabular-nums">
                        {preview.simBalance} potong
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/95 px-3 py-2 ring-1 ring-black/[0.05]">
                      <p className="text-[11px] text-[#6E6E73]">Status Alarm</p>
                      <p
                        className={cn(
                          'mt-0.5 text-sm font-bold',
                          preview.simBelowMin ? 'text-[#DC2626]' : 'text-[#15803D]'
                        )}
                      >
                        {preview.simBelowMin ? 'Di Bawah Batas' : 'Stok Aman'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/95 px-3 py-2 ring-1 ring-black/[0.05]">
                      <p className="text-[11px] text-[#6E6E73]">Saran Beli Besok</p>
                      <p className="mt-0.5 text-sm font-bold text-[#EA580C] tabular-nums">
                        {preview.simRecommended} potong
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    variant="outline"
                    onClick={handleReset}
                    disabled={isSaving || isResetting}
                    className="w-full sm:w-auto"
                  >
                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                    {isResetting ? 'Mereset...' : 'Reset ke Default DS'}
                  </Button>

                  <Button
                    type="submit"
                    disabled={isSaving || isResetting}
                    className="w-full sm:w-auto sm:min-w-[180px]"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      'Simpan Perubahan'
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Card 2: Cakupan & Kebijakan Sistem */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Cakupan & Kebijakan Sistem</CardTitle>
              <CardDescription>
                Standar operasional pencatatan 6 potongan ayam untuk tahap MVP
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div className="divide-y divide-black/[0.05] rounded-2xl border border-black/[0.05] bg-[#F8F7F4] px-4">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#EA580C]/[0.11] text-[#EA580C]"
                    >
                      <Utensils className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#1D1D1F]">
                        Bahan Baku Aktif (MVP)
                      </p>
                      <p className="text-xs text-[#6E6E73]">
                        Dada Tulang, Paha Atas, Paha Bawah, Sayap, Menthok, Dada Lembut
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline">6 Potongan • Potong</Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#16A34A]/[0.11] text-[#15803D]"
                    >
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#1D1D1F]">
                        Integritas Transaksi
                      </p>
                      <p className="text-xs text-[#6E6E73]">Riwayat tercatat penuh untuk audit</p>
                    </div>
                  </div>
                  <Badge variant="success">Append-Only</Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F59E0B]/[0.15] text-[#B45309]"
                    >
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#1D1D1F]">
                        Acuan Safety Stock Total
                      </p>
                      <p className="text-xs text-[#6E6E73]">Parameter resmi tim Data Science</p>
                    </div>
                  </div>
                  <Badge variant="warning" className="tabular-nums">
                    {dsRecommendedMinStock} potong
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Brand Identity Profile & Live Stock Health Widget */}
        <div className="space-y-6 lg:col-span-5">
          {/* Card 3: Business & Coordinator Profile Card */}
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-[#FFF7ED] via-[#FEF3C7]/60 to-white px-6 pb-5 pt-6">
              <div className="flex items-center gap-4">
                <BrandLogo size="lg" />
                <div className="min-w-0">
                  <Badge variant={dataMode === 'live' ? 'success' : 'neutral'} className="mb-1.5">
                    {dataMode === 'live' ? 'Terhubung core-api' : 'Mode Pratinjau Lokal'}
                  </Badge>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    Ayam Geprek Sarjana
                  </h2>
                  <p className="text-xs font-medium text-[#6E6E73]">Kopma UNY • Yogyakarta</p>
                </div>
              </div>
            </div>

            <CardContent className="pt-2">
              <dl className="divide-y divide-black/[0.05] rounded-2xl border border-black/[0.05] bg-[#F8F7F4] px-4">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium text-[#6E6E73]">Pengguna Aktif</dt>
                  <dd className="text-[13px] font-semibold text-[#1D1D1F]">
                    {user?.display_name || 'Koordinator AGS'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium text-[#6E6E73]">Akun Masuk</dt>
                  <dd className="truncate text-[13px] font-semibold text-[#1D1D1F]">
                    {user?.username || 'koordinator'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium text-[#6E6E73]">Peran Akses</dt>
                  <dd className="text-[13px] font-semibold text-[#C2410C]">Koordinator Tunggal</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* Card 4: Live Stock Health Widget */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#1D1D1F]">Status Stok Total</p>
              {isBelowMin ? (
                <Badge variant="danger">Perlu Restok</Badge>
              ) : (
                <Badge variant="success">Aman</Badge>
              )}
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-2 tabular-nums">
              <p className="text-[32px] font-bold leading-none tracking-[-0.03em] text-[#1D1D1F]">
                {currentStock}{' '}
                <span className="text-sm font-semibold text-[#6E6E73]">/ {minStock} potong</span>
              </p>
              <span className="text-xs font-semibold text-[#6E6E73]">{stockRatioPct}%</span>
            </div>

            <div
              aria-hidden="true"
              className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F2F1EC]"
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  isBelowMin
                    ? 'bg-gradient-to-r from-[#DC2626] via-[#EA580C] to-[#F59E0B]'
                    : 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]'
                )}
                style={{ width: `${stockRatioPct}%` }}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#6E6E73]">
              {isBelowMin
                ? `Stok total berada ${minStock - currentStock} potong di bawah ambang minimum aktif.`
                : 'Stok dapur berada pada level aman di atas ambang safety stock.'}
            </p>

            <Link
              to="/dashboard"
              className="group mt-4 inline-flex w-full items-center justify-between rounded-xl border border-black/[0.06] bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#F1EFE9]"
            >
              <span>Lihat rincian 6 potongan di Dashboard</span>
              <ChevronRight
                aria-hidden="true"
                className="h-4 w-4 text-[#6E6E73] transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
