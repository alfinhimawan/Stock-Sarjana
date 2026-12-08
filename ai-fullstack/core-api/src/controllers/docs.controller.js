const fs = require('fs');
const path = require('path');

const OPENAPI_PATH = path.resolve(__dirname, '../../contracts/core-api.openapi.yaml');
const SWAGGER_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "img-src 'self' data: https://cdn.jsdelivr.net",
  "connect-src 'self' https://stock-sarjana-api.vercel.app http://localhost:3000",
].join('; ');

const SWAGGER_HTML = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>StokSarjana Core API — Swagger Docs</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #fafafa; }
      .swagger-ui .topbar { background-color: #9e3b1e; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.onload = function () {
        window.ui = SwaggerUIBundle({
          url: '/api/v1/openapi.yaml',
          dom_id: '#swagger-ui',
          deepLinking: true,
          persistAuthorization: true,
          presets: [SwaggerUIBundle.presets.apis],
        });
      };
    </script>
  </body>
</html>`;

function createDocsController() {
  const openApiYaml = fs.readFileSync(OPENAPI_PATH, 'utf8');

  function getOpenApiSpec(_req, res) {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    return res.status(200).send(openApiYaml);
  }

  function getSwaggerUi(_req, res) {
    res.setHeader('Content-Security-Policy', SWAGGER_CSP);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(SWAGGER_HTML);
  }

  return {
    getOpenApiSpec,
    getSwaggerUi,
  };
}

module.exports = {
  createDocsController,
};
