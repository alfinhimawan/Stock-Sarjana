const API_PREFIX = '/api/v1';

const TIMEZONE = 'Asia/Jakarta';

const ITEM_CATEGORY_MVP = 'ayam';
const ITEM_UNIT_MVP = 'potong';

// Urutan resmi 6 potongan ayam sesuai tabel DS ds_safety_stock_parameter
const CHICKEN_CUTS = Object.freeze([
  'Dada Tulang',
  'Paha Atas',
  'Paha Bawah',
  'Sayap',
  'Menthok',
  'Dada Lembut',
]);

const FORECAST_HISTORY_DAYS = 30;
const FALLBACK_OPEN_DAYS = 7;
// TODO(konfirmasi): konfirmasi nilai default horizon_days=1 dengan Alvito & Glenferdinza (Tim AI)
const DEFAULT_HORIZON_DAYS = 1;
const MAX_HORIZON_DAYS = 7;

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_RECEIPT_MIMES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

const SHIFTS = Object.freeze([1, 2]);

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const JSON_BODY_LIMIT = '1mb';

const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  UNSUPPORTED_FILE_TYPE: 'UNSUPPORTED_FILE_TYPE',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  NOT_FOUND: 'NOT_FOUND',
  RECEIPT_UNREADABLE: 'RECEIPT_UNREADABLE',
  AI_QUOTA_EXCEEDED: 'AI_QUOTA_EXCEEDED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  AI_BAD_RESPONSE: 'AI_BAD_RESPONSE',
  AI_SERVICE_UNAVAILABLE: 'AI_SERVICE_UNAVAILABLE',
  AI_SERVICE_TIMEOUT: 'AI_SERVICE_TIMEOUT',
});

const STOCK_IN_SOURCES = Object.freeze({
  MANUAL: 'manual',
  SCAN_NOTA: 'scan_nota',
});

const OPNAME_STATUSES = Object.freeze({
  BALANCE: 'balance',
  TIDAK_BALANCE: 'tidak_balance',
});

const THRESHOLD_SCOPES = Object.freeze({
  TOTAL: 'total',
  ITEM: 'item',
});

const THRESHOLD_SOURCES = Object.freeze({
  DS_DEFAULT: 'ds_default',
  MANUAL: 'manual',
});

const RECOMMENDATION_SOURCES = Object.freeze({
  FORECAST: 'forecast',
  FALLBACK_7D: 'fallback_7d',
});

const AI_FEATURES = Object.freeze({
  FORECAST: 'forecast',
  RECEIPT_SCAN: 'receipt_scan',
});

const AI_LOG_STATUSES = Object.freeze({
  SUCCESS: 'success',
  TIMEOUT: 'timeout',
  QUOTA_EXCEEDED: 'quota_exceeded',
  UNAVAILABLE: 'unavailable',
  INVALID_RESPONSE: 'invalid_response',
  UNREADABLE: 'unreadable',
});

module.exports = {
  API_PREFIX,
  TIMEZONE,
  ITEM_CATEGORY_MVP,
  ITEM_UNIT_MVP,
  CHICKEN_CUTS,
  FORECAST_HISTORY_DAYS,
  FALLBACK_OPEN_DAYS,
  DEFAULT_HORIZON_DAYS,
  MAX_HORIZON_DAYS,
  MAX_RECEIPT_BYTES,
  ALLOWED_RECEIPT_MIMES,
  SHIFTS,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  JSON_BODY_LIMIT,
  ERROR_CODES,
  STOCK_IN_SOURCES,
  OPNAME_STATUSES,
  THRESHOLD_SCOPES,
  THRESHOLD_SOURCES,
  RECOMMENDATION_SOURCES,
  AI_FEATURES,
  AI_LOG_STATUSES,
};
