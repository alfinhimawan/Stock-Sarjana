const { env } = require('./env');
const AppError = require('../utils/app-error');
const { ERROR_CODES } = require('./constants');

const corsOptions = {
  origin(origin, callback) {
    // Izinkan request tanpa header Origin (health check, Postman, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    if (env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        403,
        'Origin permintaan tidak diizinkan oleh kebijakan CORS.'
      )
    );
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  credentials: false,
};

module.exports = corsOptions;
