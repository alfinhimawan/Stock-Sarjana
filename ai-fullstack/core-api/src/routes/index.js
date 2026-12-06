const express = require('express');
const createHealthRoutes = require('./health.routes');

function createApiRouter(options = {}) {
  const router = express.Router();

  router.use('/health', createHealthRoutes(options.healthDeps));

  return router;
}

module.exports = createApiRouter;
