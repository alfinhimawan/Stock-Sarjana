const AppError = require('../utils/app-error');

function notFoundMiddleware(req, res, next) {
  return next(AppError.notFound(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`));
}

module.exports = notFoundMiddleware;
