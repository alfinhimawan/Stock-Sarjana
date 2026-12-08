const express = require('express');
const { createDocsController } = require('../controllers/docs.controller');

function createDocsRoutes() {
  const router = express.Router();
  const docsController = createDocsController();

  // Publik: dokumentasi kontrak OpenAPI & Swagger UI interaktif
  router.get('/docs', docsController.getSwaggerUi);
  router.get('/openapi.yaml', docsController.getOpenApiSpec);

  return router;
}

module.exports = createDocsRoutes;
