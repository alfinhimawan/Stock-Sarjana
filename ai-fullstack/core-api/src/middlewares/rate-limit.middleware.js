const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');
const { ERROR_CODES } = require('../config/constants');
const { fail } = require('../utils/api-response');

function createLoginRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs || 15 * 60 * 1000, // 15 menit
    max: overrides.max || (env.isTest ? 1000 : 10),
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      return fail(res, {
        httpStatus: 429,
        code: 'TOO_MANY_REQUESTS',
        message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
        requestId: req.requestId || req.id || null,
      });
    },
  });
}

function createAiRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs || 15 * 60 * 1000,
    max: overrides.max || (env.isTest ? 1000 : 30),
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      return fail(res, {
        httpStatus: 429,
        code: ERROR_CODES.AI_QUOTA_EXCEEDED,
        message: 'Batas permintaan layanan AI tercapai. Silakan coba lagi beberapa saat lagi.',
        requestId: req.requestId || req.id || null,
      });
    },
  });
}

module.exports = {
  createLoginRateLimiter,
  createAiRateLimiter,
};
