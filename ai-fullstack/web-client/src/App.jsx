import { AuthProvider } from '@/context/AuthContext';
import { StockStoreProvider } from '@/context/StockStoreContext';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <StockStoreProvider>
          <AppRouter />
        </StockStoreProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
