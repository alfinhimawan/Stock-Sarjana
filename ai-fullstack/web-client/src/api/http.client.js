import axios from 'axios';

const TOKEN_STORAGE_KEY = 'stoksarjana_access_token';

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika storage diblokir
  }
}

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !token.startsWith('demo-session-')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const requestUrl = error?.config?.url || '';
      if (!requestUrl.includes('/auth/login')) {
        setStoredToken(null);
        window.dispatchEvent(new CustomEvent('stoksarjana:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Menentukan apakah error terjadi karena core-api belum aktif atau endpoint belum tersedia.
 */
export function isBackendUnavailableError(error) {
  if (!error) return false;
  if (!error.response) return true;
  return error.response.status === 404 || error.response.status >= 502;
}

/**
 * Ekstrak pesan error Bahasa Indonesia terstandar dari respons core-api.
 */
export function extractApiErrorMessage(error, fallback = 'Terjadi kesalahan. Silakan coba lagi.') {
  const apiError = error?.response?.data?.error;
  if (apiError?.message) {
    return apiError.message;
  }
  return fallback;
}
