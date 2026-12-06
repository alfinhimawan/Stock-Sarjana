const express = require('express');
const createHealthRoutes = require('./health.routes');
const createAuthRoutes = require('./auth.routes');

function createApiRouter(options = {}) {
  const router = express.Router();

  router.use('/health', createHealthRoutes(options.healthDeps));
  router.use('/auth', createAuthRoutes({
    authDeps: options.authDeps,
    loginRateLimit: options.loginRateLimit,
  }));

  return router;
}

module.exports = createApiRouter;
