import { useCallback, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStockStore } from '@/context/StockStoreContext';
import { BrandLogo } from '@/components/ui/brand-logo';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SidebarContent } from './SidebarContent';
import { MobileNavDrawer } from './MobileNavDrawer';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/stok-masuk': 'Stok Masuk',
  '/stok-keluar': 'Stok Keluar',
  '/stock-opname': 'Stock Opname',
  '/rekomendasi-beli': 'Rekomendasi Beli',
  '/bandingkan-kasir': 'Bandingkan Kasir',
  '/dasbor-analisis': 'Dasbor Analisis',
  '/pengaturan-stok': 'Pengaturan Stok',
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const { isBelowMin, currentStock, isHydrating, hydrationError, retryHydration } =
    useStockStore();
  const navigate = useNavigate();
  const location = useLocation();

  const drawerRef = useRef(null);
  const openButtonRef = useRef(null);
  const hasBeenVisibleRef = useRef(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openDrawer = useCallback(async () => {
    const dialog = drawerRef.current;
    if (!dialog || dialog.open) return;

    const scroller = dialog.querySelector('.nav-drawer-scroller');
    hasBeenVisibleRef.current = false;
    dialog.showModal();
    setDrawerOpen(true);

    if (scroller) {
      const supportsInitialTarget =
        typeof CSS !== 'undefined' && CSS.supports('scroll-initial-target', 'nearest');
      if (!supportsInitialTarget) {
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        );
      }
      scroller.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, []);

  const handleLogout = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'StokSarjana';

  return (
    <div className="min-h-[100svh] lg:flex">
      {/* Desktop persistent frosted sidebar */}
      <aside
        aria-label="Navigasi samping"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[256px] lg:flex-col lg:border-r lg:border-black/[0.06] lg:bg-white/90 lg:backdrop-blur-xl"
      >
        <SidebarContent user={user} onLogout={handleLogout} />
      </aside>

      {/* Mobile & Tablet swipeable navigation drawer */}
      <MobileNavDrawer
        drawerRef={drawerRef}
        openButtonRef={openButtonRef}
        hasBeenVisibleRef={hasBeenVisibleRef}
        user={user}
        onLogout={handleLogout}
        onOpenChange={setDrawerOpen}
      />

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[256px]">
        {/* Mobile & Tablet frosted top header */}
        <header className="mobile-topbar sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-black/[0.06] bg-white/85 backdrop-blur-xl lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              ref={openButtonRef}
              type="button"
              onClick={openDrawer}
              aria-label="Buka menu navigasi"
              aria-controls="mobile-nav-drawer"
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-[#F3F2EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </button>
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight tracking-[-0.015em] text-[#1D1D1F]">
                StokSarjana
              </p>
              <p className="text-[11px] font-medium leading-tight text-[#6E6E73]">{currentTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-[#F8F7F4] px-3 py-1 text-xs font-semibold text-[#1D1D1F] tabular-nums shadow-xs"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${isBelowMin ? 'bg-[#DC2626]' : 'bg-[#16A34A]'}`}
            />
            <span>{currentStock} ptg</span>
          </button>
        </header>

        {/* Page canvas */}
        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-9">
          {isHydrating ? (
            <LoadingState message="Memuat data stok terkini dari server..." className="my-8" />
          ) : hydrationError ? (
            <ErrorState
              title="Gagal memuat data stok dari server"
              message={hydrationError}
              onRetry={retryHydration}
              className="my-8"
            />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
