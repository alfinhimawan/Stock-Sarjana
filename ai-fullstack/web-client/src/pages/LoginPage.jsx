import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { execute: submitLogin, isLoading } = useAsyncAction(async (creds) => {
    return login(creds);
  });

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (!username.trim() || !password) {
      setErrorMessage('Username atau email dan kata sandi wajib diisi.');
      return;
    }

    try {
      await submitLogin({ username, password });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setErrorMessage(
        err?.message || 'Kata sandi salah. Periksa kembali akun koordinator Anda.'
      );
    }
  };

  return (
    <div className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden bg-[#F8F7F4] px-4 py-10 sm:px-6">
      {/* Subtle sunlit warm ambient glow matching AGS brand */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-[34rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#F59E0B]/20 via-[#EA580C]/15 to-[#DC2626]/10 blur-3xl"
      />

      <div className="relative w-full max-w-[430px]">
        <div className="rounded-[28px] border border-black/[0.06] bg-white/95 p-7 shadow-[0_24px_60px_-20px_rgba(28,25,23,0.12),0_2px_6px_rgba(28,25,23,0.04)] backdrop-blur-xl sm:p-9">
          {/* Official AGS Logo & Brand Header */}
          <div className="flex flex-col items-center text-center">
            <BrandLogo size="xl" />
            <h1 className="mt-5 text-[27px] font-bold tracking-[-0.03em] text-[#1D1D1F]">
              StokSarjana
            </h1>
            <p className="mt-1 text-[13.5px] text-[#6E6E73]">
              Sistem Pengendalian Stok Ayam Geprek Sarjana
            </p>
          </div>

          {/* Refined Apple-style Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#DC2626]/15 bg-[#FEF2F2] px-3.5 py-3"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <span className="text-[13px] font-medium leading-snug text-[#B91C1C]">
                {errorMessage}
              </span>
            </div>
          )}

          {/* Sign-in Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <Label htmlFor="login-username">Username atau Email</Label>
              <Input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="next"
                required
                placeholder="koordinator@ags.uny.ac.id"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isLoading}
              />
            </div>

            <div>
              <Label htmlFor="login-password">Kata Sandi</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#86868B] transition-colors hover:bg-[#F2F1EC] hover:text-[#1D1D1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-[18px] w-[18px]" />
                  ) : (
                    <Eye aria-hidden="true" className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="mt-2 w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                'Masuk ke Dasbor'
              )}
            </Button>
          </form>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-[#86868B]">
          <Lock aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Akses khusus Koordinator Ayam Geprek Sarjana • Kopma UNY</span>
        </p>
      </div>
    </div>
  );
}
