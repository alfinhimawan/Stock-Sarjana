const AppError = require('../utils/app-error');
const { fail } = require('../utils/api-response');
const { ERROR_CODES } = require('../config/constants');
const logger = require('../config/logger');

function mapKnownError(err) {
  if (err instanceof AppError) {
    return err;
  }

  // Galat parsing JSON body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return AppError.badRequest('Format JSON pada body permintaan tidak valid.');
  }

  // Galat validasi Joi (jika terlempar langsung)
  if (err && err.isJoi) {
    const details = err.details.map((item) => ({
      field: item.path.join('.'),
      message: item.message,
    }));
    return AppError.badRequest('Data yang dikirim tidak valid.', details);
  }

  // Galat Multer (upload gambar / file)
  if (err && err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return AppError.badRequest(
        'Ukuran file melebihi batas maksimum yang diizinkan.',
        null,
        ERROR_CODES.FILE_TOO_LARGE
      );
    }
    return AppError.badRequest('Gagal memproses file yang diunggah.');
  }

  // Galat PostgreSQL constraint umum (tanpa membocorkan detail SQL)
  if (err && typeof err.code === 'string') {
    if (err.code === '23505') {
      return AppError.badRequest('Data duplikat terdeteksi dan tidak dapat disimpan.');
    }
    if (err.code === '23503') {
      return AppError.badRequest('Referensi data terkait tidak ditemukan.');
    }
    if (err.code === '23514' || err.code === '22P02') {
      return AppError.badRequest('Format atau nilai data tidak sesuai aturan basis data.');
    }
  }

  return AppError.internal('Terjadi kesalahan internal pada server.');
}

function errorHandlerMiddleware(err, req, res, _next) {
  const mappedError = mapKnownError(err);
  const requestId = req.requestId || req.id || null;

  const logPayload = {
    request_id: requestId,
    method: req.method,
    url: req.originalUrl,
    status: mappedError.httpStatus,
    code: mappedError.code,
  };

  if (mappedError.httpStatus >= 500) {
    logger.error({ ...logPayload, err }, 'Unhandled server error');
  } else {
    logger.warn(logPayload, mappedError.message);
  }

  return fail(res, {
    httpStatus: mappedError.httpStatus,
    code: mappedError.code,
    message: mappedError.message,
    details: mappedError.details,
    requestId,
  });
}

module.exports = errorHandlerMiddleware;
