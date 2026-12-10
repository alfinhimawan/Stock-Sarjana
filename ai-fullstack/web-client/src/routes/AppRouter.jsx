import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { StockInPage } from '@/pages/StockInPage';
import { StockOutPage } from '@/pages/StockOutPage';
import { StockOpnamePage } from '@/pages/StockOpnamePage';
import { RecommendationPage } from '@/pages/RecommendationPage';
import { ReconciliationPage } from '@/pages/ReconciliationPage';
import { AnalyticsDashboardPage } from '@/pages/AnalyticsDashboardPage';
import { StockSettingsPage } from '@/pages/StockSettingsPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/stok-masuk" element={<StockInPage />} />
            <Route path="/stok-keluar" element={<StockOutPage />} />
            <Route path="/stock-opname" element={<StockOpnamePage />} />
            <Route path="/rekomendasi-beli" element={<RecommendationPage />} />
            <Route path="/bandingkan-kasir" element={<ReconciliationPage />} />
            <Route path="/dasbor-analisis" element={<AnalyticsDashboardPage />} />
            <Route path="/pengaturan-stok" element={<StockSettingsPage />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
