const { ERROR_CODES } = require('../config/constants');

class AppError extends Error {
  constructor(code, httpStatus, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Permintaan tidak valid.', details = null, code = ERROR_CODES.VALIDATION_ERROR) {
    return new AppError(code, 400, message, details);
  }

  static unauthorized(message = 'Autentikasi diperlukan.', code = ERROR_CODES.UNAUTHENTICATED) {
    return new AppError(code, 401, message);
  }

  static notFound(message = 'Data atau endpoint tidak ditemukan.') {
    return new AppError(ERROR_CODES.NOT_FOUND, 404, message);
  }

  static unprocessable(message = 'Data tidak dapat diproses.', code = ERROR_CODES.RECEIPT_UNREADABLE, details = null) {
    return new AppError(code, 422, message, details);
  }

  static tooManyRequests(message = 'Terlalu banyak permintaan. Silakan coba lagi nanti.', code = ERROR_CODES.AI_QUOTA_EXCEEDED) {
    return new AppError(code, 429, message);
  }

  static badGateway(message = 'Respons dari layanan AI tidak valid.', code = ERROR_CODES.AI_BAD_RESPONSE) {
    return new AppError(code, 502, message);
  }

  static serviceUnavailable(message = 'Layanan sementara tidak tersedia.', code = ERROR_CODES.AI_SERVICE_UNAVAILABLE) {
    return new AppError(code, 503, message);
  }

  static gatewayTimeout(message = 'Waktu tunggu layanan habis.', code = ERROR_CODES.AI_SERVICE_TIMEOUT) {
    return new AppError(code, 504, message);
  }

  static internal(message = 'Terjadi kesalahan pada server.') {
    return new AppError(ERROR_CODES.INTERNAL_ERROR, 500, message);
  }
}

module.exports = AppError;
