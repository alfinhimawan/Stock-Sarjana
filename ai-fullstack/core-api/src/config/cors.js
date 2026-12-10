const { env } = require('./env');
const AppError = require('../utils/app-error');
const { ERROR_CODES } = require('./constants');

function buildCorsOptionsDelegate(req, callback) {
  const origin = req.header('Origin');
  const host = req.header('Host');

  // Izinkan request tanpa header Origin (health check, Postman, server-to-server)
  if (!origin) {
    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      credentials: false,
    });
  }

  // Izinkan same-origin (mis. Swagger UI /api/v1/docs pada domain API sendiri) atau allowlist CORS_ORIGINS
  const isSameOrigin =
    Boolean(host) && (origin === `https://${host}` || origin === `http://${host}`);

  if (isSameOrigin || env.corsOrigins.includes(origin)) {
    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      credentials: false,
    });
  }

  return callback(
    new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      403,
      'Origin permintaan tidak diizinkan oleh kebijakan CORS.'
    )
  );
}

module.exports = buildCorsOptionsDelegate;
