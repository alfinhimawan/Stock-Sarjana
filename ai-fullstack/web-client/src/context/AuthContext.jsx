import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as authApi from '@/api/auth.api';
import {
  extractApiErrorMessage,
  getStoredToken,
  httpClient,
  isBackendUnavailableError,
  setStoredToken,
} from '@/api/http.client';
import { DEFAULT_COORDINATOR_USER } from '@/lib/mock-data';

const USER_STORAGE_KEY = 'stoksarjana_user_profile';

function isRemoteApiConfigured() {
  const baseUrl = String(httpClient.defaults.baseURL || '');
  return /^https?:\/\/(?!localhost\b|127\.0\.0\.1\b)/i.test(baseUrl);
}

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredUser(user) {
  try {
    if (user) {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => readStoredUser());
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    writeStoredUser(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('stoksarjana:unauthorized', onUnauthorized);
    return () => window.removeEventListener('stoksarjana:unauthorized', onUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) setInitializing(false);
        return;
      }

      if (existingToken.startsWith('demo-session-')) {
        if (active) {
          setUser((prev) => prev || DEFAULT_COORDINATOR_USER);
          setInitializing(false);
        }
        return;
      }

      try {
        const profile = await authApi.getMe();
        if (active) {
          setUser(profile);
          writeStoredUser(profile);
        }
      } catch (err) {
        if (active) {
          if (err?.response?.status === 401) {
            clearSession();
          } else {
            setUser((prev) => prev || DEFAULT_COORDINATOR_USER);
          }
        }
      } finally {
        if (active) setInitializing(false);
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async ({ username, password }) => {
    const trimmedUser = username.trim();
    const rawPassword = password || '';

    try {
      const result = await authApi.login({ username: trimmedUser, password: rawPassword });
      setStoredToken(result.token);
      writeStoredUser(result.user);
      setToken(result.token);
      setUser(result.user);
      return { mode: 'live', user: result.user };
    } catch (err) {
      // Jika core-api aktif dan menolak kredensial (401/400), tampilkan pesan langsung
      if (!isBackendUnavailableError(err)) {
        const msg = extractApiErrorMessage(
          err,
          'Kata sandi salah. Periksa kembali akun koordinator Anda.'
        );
        throw new Error(msg);
      }

      // Jika VITE_API_BASE_URL mengarah ke backend remote (bukan localhost),
      // tampilkan error jaringan/CORS secara jujur daripada masuk mode pratinjau diam-diam
      if (isRemoteApiConfigured()) {
        throw new Error(
          extractApiErrorMessage(
            err,
            'Tidak dapat terhubung ke server core-api. Periksa koneksi internet atau konfigurasi CORS.'
          )
        );
      }

      // Mode pratinjau lokal saat core-api localhost belum dijalankan
      if (rawPassword.length < 4 || rawPassword.toLowerCase() === 'salah') {
        throw new Error('Kata sandi salah. Periksa kembali akun koordinator Anda.');
      }

      const demoToken = `demo-session-${Date.now()}`;
      const demoUser = {
        ...DEFAULT_COORDINATOR_USER,
        username: trimmedUser || DEFAULT_COORDINATOR_USER.username,
      };
      setStoredToken(demoToken);
      writeStoredUser(demoUser);
      setToken(demoToken);
      setUser(demoUser);
      return { mode: 'preview', user: demoUser };
    }
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        initializing,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
