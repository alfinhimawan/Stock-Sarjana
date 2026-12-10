const { ERROR_CODES, AI_LOG_STATUSES } = require('../config/constants');
const AppError = require('../utils/app-error');

function extractRemoteMessage(error) {
  const data = error && error.response ? error.response.data : null;
  if (!data) return null;
  if (typeof data.detail === 'string') return data.detail;
  if (data.detail && typeof data.detail.message === 'string') return data.detail.message;
  if (typeof data.message === 'string') return data.message;
  return null;
}

function isRetryableScanError(error) {
  if (!error) return false;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || error.code === 'ECONNRESET') {
    return true;
  }
  const status = error.response ? error.response.status : null;
  if (!status) return true; // network error (ECONNREFUSED, socket hang up)
  return status >= 500;
}

function mapAiError(error, context = 'forecast') {
  if (error instanceof AppError) {
    return error;
  }

  const code = error && error.code ? error.code : '';
  const status = error && error.response ? error.response.status : null;
  const remoteMessage = extractRemoteMessage(error);

  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return AppError.gatewayTimeout(
      context === 'receipt_scan'
        ? 'Waktu tunggu pemindaian nota habis. Silakan coba lagi atau isi manual.'
        : 'Waktu tunggu layanan prediksi AI habis.',
      ERROR_CODES.AI_SERVICE_TIMEOUT
    );
  }

  if (status === 429) {
    return AppError.tooManyRequests(
      context === 'receipt_scan'
        ? 'Kuota pemindaian nota sedang penuh. Silakan isi stok masuk secara manual.'
        : 'Kuota layanan prediksi AI sedang penuh.',
      ERROR_CODES.AI_QUOTA_EXCEEDED
    );
  }

  if (status === 422) {
    if (context === 'receipt_scan') {
      return AppError.unprocessable(
        remoteMessage || 'Foto nota tidak terbaca atau bukan nota pembelian. Silakan isi manual.',
        ERROR_CODES.RECEIPT_UNREADABLE
      );
    }
    return AppError.badGateway(
      remoteMessage || 'Permintaan prediksi tidak dapat diproses oleh layanan AI.',
      ERROR_CODES.AI_BAD_RESPONSE
    );
  }

  if (status === 401 || status === 403 || !status || status >= 500) {
    return AppError.serviceUnavailable(
      context === 'receipt_scan'
        ? 'Layanan pemindaian nota sedang tidak tersedia. Silakan isi manual.'
        : 'Layanan prediksi AI sedang tidak tersedia.',
      ERROR_CODES.AI_SERVICE_UNAVAILABLE
    );
  }

  return AppError.badGateway(
    remoteMessage || 'Respons dari layanan AI tidak valid.',
    ERROR_CODES.AI_BAD_RESPONSE
  );
}

function mapErrorToAiLogStatus(appError) {
  if (!appError) return AI_LOG_STATUSES.UNAVAILABLE;
  switch (appError.code) {
    case ERROR_CODES.AI_SERVICE_TIMEOUT:
      return AI_LOG_STATUSES.TIMEOUT;
    case ERROR_CODES.AI_QUOTA_EXCEEDED:
      return AI_LOG_STATUSES.QUOTA_EXCEEDED;
    case ERROR_CODES.RECEIPT_UNREADABLE:
      return AI_LOG_STATUSES.UNREADABLE;
    case ERROR_CODES.AI_BAD_RESPONSE:
      return AI_LOG_STATUSES.INVALID_RESPONSE;
    default:
      return AI_LOG_STATUSES.UNAVAILABLE;
  }
}

module.exports = {
  isRetryableScanError,
  mapAiError,
  mapErrorToAiLogStatus,
};
