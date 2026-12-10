const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const opnameValidator = require('../validators/opname.validator');
const { createOpnameController } = require('../controllers/opname.controller');

function createOpnameRoutes(opnameDeps = {}) {
  const router = express.Router();
  const opnameController = createOpnameController(opnameDeps);

  router.use(authMiddleware);
  router.post('/', validate(opnameValidator.create), opnameController.create);
  router.get('/', validate(opnameValidator.list), opnameController.list);
  router.get('/:batchId', validate(opnameValidator.batchIdParams), opnameController.getByBatchId);

  return router;
}

module.exports = createOpnameRoutes;
