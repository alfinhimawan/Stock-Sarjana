const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const stockInValidator = require('../validators/stock-in.validator');
const { createStockInController } = require('../controllers/stock-in.controller');

function createStockInRoutes(stockInDeps = {}) {
  const router = express.Router();
  const stockInController = createStockInController(stockInDeps);

  router.use(authMiddleware);
  router.post('/', validate(stockInValidator.create), stockInController.create);
  router.get('/', validate(stockInValidator.list), stockInController.list);
  // Wajib didaftarkan sebelum /:id agar /summary tidak tertangkap sebagai parameter :id
  router.get('/summary', validate(stockInValidator.summary), stockInController.summary);
  router.get('/:id', validate(stockInValidator.getById), stockInController.getById);

  return router;
}

module.exports = createStockInRoutes;
