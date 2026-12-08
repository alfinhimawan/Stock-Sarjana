const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const thresholdValidator = require('../validators/threshold.validator');
const { createThresholdController } = require('../controllers/threshold.controller');

function createThresholdRoutes(thresholdDeps = {}) {
  const router = express.Router();
  const thresholdController = createThresholdController(thresholdDeps);

  router.use(authMiddleware);
  router.get('/', thresholdController.list);
  router.patch('/:key', validate(thresholdValidator.update), thresholdController.update);
  router.post('/:key/reset', validate(thresholdValidator.keyParams), thresholdController.reset);

  return router;
}

module.exports = createThresholdRoutes;
