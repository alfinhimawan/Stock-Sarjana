const request = require('supertest');
const createApp = require('../../src/app');

describe('P0 Scaffold — Health & 404 Error Handler', () => {
  test('GET /api/v1/health mengembalikan HTTP 200 dengan format respons seragam (DB ok, AI mock)', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
        checkAiHealth: jest.fn().mockResolvedValue('mock'),
      },
    });

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        service: 'stoksarjana-core-api',
        environment: 'test',
        timestamp: expect.any(String),
        dependencies: {
          database: 'ok',
          ai_service: 'mock',
        },
      },
    });
  });

  test('GET /api/v1/health tetap mengembalikan HTTP 200 saat ai_service down', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
        checkAiHealth: jest.fn().mockResolvedValue('down'),
      },
    });

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.dependencies).toEqual({
      database: 'ok',
      ai_service: 'down',
    });
  });

  test('GET /api/v1/health meneruskan header X-Request-Id yang valid', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
        checkAiHealth: jest.fn().mockResolvedValue('mock'),
      },
    });

    const res = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', 'req-test-123456');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('req-test-123456');
  });

  test('Rute tidak ditemukan mengembalikan HTTP 404 dengan format JSON error seragam', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
      },
    });

    const res = await request(app).get('/api/v1/endpoint-tidak-ada');

    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: expect.stringContaining('tidak ditemukan'),
        request_id: res.headers['x-request-id'],
      },
    });
  });

  test('Body JSON tidak valid mengembalikan HTTP 400 VALIDATION_ERROR seragam', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
      },
    });

    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{ "broken_json": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.stringContaining('JSON'),
        request_id: expect.any(String),
      },
    });
  });

  test('GET /api/v1/openapi.yaml dan GET /api/v1/docs menyediakan dokumentasi Swagger publik', async () => {
    const app = createApp({
      healthDeps: {
        checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
      },
    });

    const yamlRes = await request(app).get('/api/v1/openapi.yaml');
    expect(yamlRes.status).toBe(200);
    expect(yamlRes.headers['content-type']).toContain('text/yaml');
    expect(yamlRes.text).toContain('openapi: 3.0.3');

    const docsRes = await request(app).get('/api/v1/docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.headers['content-type']).toContain('text/html');
    expect(docsRes.text).toContain('SwaggerUIBundle');
  });
});
