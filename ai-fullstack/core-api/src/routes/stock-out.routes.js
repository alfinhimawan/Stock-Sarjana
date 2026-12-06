const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const stockOutValidator = require('../validators/stock-out.validator');
const { createStockOutController } = require('../controllers/stock-out.controller');

function createStockOutRoutes(stockOutDeps = {}) {
  const router = express.Router();
  const stockOutController = createStockOutController(stockOutDeps);

  router.use(authMiddleware);
  router.post('/', validate(stockOutValidator.create), stockOutController.create);
  router.get('/', validate(stockOutValidator.list), stockOutController.list);
  router.get('/:id', validate(stockOutValidator.getById), stockOutController.getById);

  return router;
}

module.exports = createStockOutRoutes;
