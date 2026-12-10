import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  Download,
  Upload,
  ClipboardCheck,
  ShoppingCart,
  BarChart2,
  ExternalLink,
  SlidersHorizontal,
  LogOut,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { cn } from '@/lib/utils';

const PRIMARY_NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid },
  { label: 'Stok Masuk', to: '/stok-masuk', icon: Download },
  { label: 'Stok Keluar', to: '/stok-keluar', icon: Upload },
  { label: 'Stock Opname', to: '/stock-opname', icon: ClipboardCheck },
  { label: 'Rekomendasi Beli', to: '/rekomendasi-beli', icon: ShoppingCart },
];

const ANALYTICS_NAV = [
  { label: 'Bandingkan Kasir', to: '/bandingkan-kasir', icon: BarChart2 },
  { label: 'Dasbor Analisis', to: '/dasbor-analisis', icon: ExternalLink },
];

export function SidebarContent({ user, onNavigate, onLogout, showCloseButton = false, onClose }) {
  const linkClass = ({ isActive }) =>
    cn(
      'group relative flex items-center gap-3 rounded-[13px] px-3 py-2.5 text-[13.5px] transition-all duration-150',
      isActive
        ? 'bg-[#EA580C]/[0.10] font-semibold text-[#C2410C]'
        : 'font-medium text-[#52525B] hover:bg-[#F3F2EE] hover:text-[#1D1D1F]'
    );

  const initials = (user?.display_name || 'Koordinator AGS')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div className="flex h-full flex-col bg-white/95 backdrop-blur-xl">
      {/* Brand header with official AGS logo */}
      <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
        <NavLink
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
        >
          <BrandLogo size="md" />
          <div className="min-w-0">
            <p className="text-[15.5px] font-bold leading-tight tracking-[-0.02em] text-[#1D1D1F]">
              StokSarjana
            </p>
            <p className="mt-0.5 text-[11px] font-medium leading-tight text-[#EA580C]">
              Ayam Geprek Sarjana
            </p>
          </div>
        </NavLink>

        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="Tutup menu navigasi"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F2EE] text-[#6E6E73] transition-colors hover:bg-[#E7E5DE] hover:text-[#1D1D1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Main navigation groups */}
      <div className="apple-scrollbar flex-1 overflow-y-auto px-3.5 py-2 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#86868B]">
            UTAMA
          </p>
          <ul className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink to={item.to} onClick={onNavigate} className={linkClass}>
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#EA580C]"
                          />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            'h-[18px] w-[18px] shrink-0 stroke-[1.85]',
                            isActive ? 'text-[#EA580C]' : 'text-[#71717A] group-hover:text-[#1D1D1F]'
                          )}
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#86868B]">
            ANALITIK
          </p>
          <ul className="space-y-1">
            {ANALYTICS_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink to={item.to} onClick={onNavigate} className={linkClass}>
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#EA580C]"
                          />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            'h-[18px] w-[18px] shrink-0 stroke-[1.85]',
                            isActive ? 'text-[#EA580C]' : 'text-[#71717A] group-hover:text-[#1D1D1F]'
                          )}
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Footer settings & Apple-style coordinator account card */}
      <div className="mt-auto px-3.5 pb-4 pt-2 space-y-3">
        <NavLink to="/pengaturan-stok" onClick={onNavigate} className={linkClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#EA580C]"
                />
              )}
              <SlidersHorizontal
                aria-hidden="true"
                className={cn(
                  'h-[18px] w-[18px] shrink-0 stroke-[1.85]',
                  isActive ? 'text-[#EA580C]' : 'text-[#71717A] group-hover:text-[#1D1D1F]'
                )}
              />
              <span>Pengaturan Stok</span>
            </>
          )}
        </NavLink>

        <div className="rounded-2xl border border-black/[0.05] bg-[#F8F7F4] p-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-xs font-bold text-white shadow-xs"
            >
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold leading-tight text-[#1D1D1F]">
                {user?.display_name || 'Koordinator AGS'}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#6E6E73]">Kopma UNY</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-black/[0.06] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
}
