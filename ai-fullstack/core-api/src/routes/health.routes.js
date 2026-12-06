const express = require('express');
const { createHealthController } = require('../controllers/health.controller');

function createHealthRoutes(healthDeps = {}) {
  const router = express.Router();
  const healthController = createHealthController(healthDeps);

  // Publik: tanpa auth.middleware
  router.get('/', healthController.getHealth);

  return router;
}

module.exports = createHealthRoutes;
