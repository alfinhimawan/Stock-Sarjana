const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const { createItemController } = require('../controllers/item.controller');

function createItemRoutes(itemDeps = {}) {
  const router = express.Router();
  const itemController = createItemController(itemDeps);

  router.use(authMiddleware);
  router.get('/', itemController.list);

  return router;
}

module.exports = createItemRoutes;
