const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createLoginRateLimiter } = require('../middlewares/rate-limit.middleware');
const authValidator = require('../validators/auth.validator');
const { createAuthController } = require('../controllers/auth.controller');

function createAuthRoutes(options = {}) {
  const router = express.Router();
  const authController = createAuthController(options.authDeps);
  const loginRateLimiter = createLoginRateLimiter(options.loginRateLimit);

  // Publik: login dengan rate limit & validasi Joi
  router.post('/login', loginRateLimiter, validate(authValidator.login), authController.login);

  // Terproteksi JWT
  router.get('/me', authMiddleware, authController.me);

  return router;
}

module.exports = createAuthRoutes;
