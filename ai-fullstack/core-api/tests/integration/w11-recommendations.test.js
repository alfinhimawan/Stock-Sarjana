const crypto = require('crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const { env } = require('../../src/config/env');
const { createMockAiClient } = require('../../src/integrations/ai-service.mock.client');

function createW11Harness({ predictScenario = 'success', totalStock = 150, safetyStock = 100 } = {}) {
  const aiLogs = [];
  const recommendations = [];

  const stockMovementRepository = {
    getBalanceAggregates: jest.fn(async () => [
      {
        item_id: 1,
        item_code: 'dada-tulang',
        item_name: 'Dada Tulang',
        unit: 'potong',
        opening_qty: totalStock,
        total_in_qty: 0,
        total_out_qty: 0,
      },
    ]),
  };

  const thresholdRepository = {
    findTotal: jest.fn(async () => ({
      id: 1,
      scope: 'total',
      item_id: null,
      min_stock: safetyStock,
      ds_default_value: 100,
      source: 'ds_default',
    })),
  };

  const dsUsageRepository = {
    findUnifiedUsageInRange: jest.fn(async () => [
      { tanggal: '2026-12-01', pemakaian_ayam: 243, sumber: 'data_science' },
      { tanggal: '2026-12-07', pemakaian_ayam: 257, sumber: 'aplikasi' },
    ]),
    findLastOpenDaysUsage: jest.fn(async () => [
      { tanggal: '2026-12-07', pemakaian_ayam: 250, sumber: 'aplikasi' },
      { tanggal: '2026-12-01', pemakaian_ayam: 230, sumber: 'data_science' },
      { tanggal: '2026-11-30', pemakaian_ayam: 240, sumber: 'data_science' },
      { tanggal: '2026-11-28', pemakaian_ayam: 240, sumber: 'data_science' },
      { tanggal: '2026-11-27', pemakaian_ayam: 240, sumber: 'data_science' },
      { tanggal: '2026-11-26', pemakaian_ayam: 240, sumber: 'data_science' },
      { tanggal: '2026-11-25', pemakaian_ayam: 240, sumber: 'data_science' },
    ]),
  };

  const aiLogRepository = {
    create: jest.fn(async (data) => {
      const row = { id: crypto.randomUUID(), ...data, created_at: new Date().toISOString() };
      aiLogs.push(row);
      return row;
    }),
  };

  const recommendationRepository = {
    create: jest.fn(async (data) => {
      const row = { id: crypto.randomUUID(), ...data, created_at: new Date().toISOString() };
      recommendations.push(row);
      return row;
    }),
    findPaginated: jest.fn(async ({ limit, offset }) => ({
      rows: recommendations.slice(offset, offset + limit),
      total: recommendations.length,
    })),
  };

  const aiClient = createMockAiClient({ predictScenario });

  const app = createApp({
    recommendationDeps: {
      stockMovementRepository,
      thresholdRepository,
      dsUsageRepository,
      aiLogRepository,
      recommendationRepository,
      aiClient,
      getToday: () => '2026-12-08',
    },
  });

  return { app, aiLogs, recommendations, dsUsageRepository };
}

describe('Integration (W11) — Rekomendasi Pembelian, AI Forecast, & Fallback 7 Hari', () => {
  const authToken = jwt.sign(
    { sub: '11111111-1111-4111-8111-111111111111', username: 'koordinator' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  test('menolak akses tanpa JWT (401) dan horizon_days di luar 1..7 (400)', async () => {
    const { app } = createW11Harness();

    const noAuth = await request(app).get('/api/v1/recommendations/purchase');
    expect(noAuth.status).toBe(401);

    const badHorizon = await request(app)
      .get('/api/v1/recommendations/purchase?horizon_days=10')
      .set('Authorization', `Bearer ${authToken}`);
    expect(badHorizon.status).toBe(400);
    expect(badHorizon.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('mode forecast sukses: prediksi 240 + SS 100 - sisa 150 = 190, tercatat di ai_request_logs & purchase_recommendations', async () => {
    const { app, aiLogs, recommendations } = createW11Harness({
      predictScenario: 'success',
      totalStock: 150,
      safetyStock: 100,
    });

    const res = await request(app)
      .get('/api/v1/recommendations/purchase?horizon_days=1')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      as_of_date: '2026-12-08',
      horizon_days: 1,
      recommended_qty: 190,
      source: 'forecast',
      model_name: 'random_forest',
      formula: {
        predicted_usage_sum: 240,
        safety_stock: 100,
        current_stock: 150,
      },
    });
    expect(res.body.data.warning).toBeUndefined();
    expect(aiLogs).toHaveLength(1);
    expect(aiLogs[0].status).toBe('success');
    expect(recommendations).toHaveLength(1);

    // Riwayat rekomendasi
    const listRes = await request(app)
      .get('/api/v1/recommendations?page=1&limit=10')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBe(1);
  });

  test('mode AI timeout: tetap HTTP 200 dengan source=fallback_7d, warning Bahasa Indonesia, rumus sama, & log timeout tersimpan', async () => {
    const { app, aiLogs, recommendations } = createW11Harness({
      predictScenario: 'timeout',
      totalStock: 150,
      safetyStock: 100,
    });

    const res = await request(app)
      .get('/api/v1/recommendations/purchase?horizon_days=1')
      .set('Authorization', `Bearer ${authToken}`);

    // Rata-rata 7 hari buka pada harness = 240 -> 240 + 100 - 150 = 190
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      horizon_days: 1,
      recommended_qty: 190,
      source: 'fallback_7d',
      fallback_avg_7d: 240,
      formula: {
        predicted_usage_sum: 240,
        safety_stock: 100,
        current_stock: 150,
      },
      warning:
        'Layanan prediksi sedang tidak tersedia. Ditampilkan perkiraan cadangan rata-rata 7 hari buka terakhir.',
    });

    expect(aiLogs).toHaveLength(1);
    expect(aiLogs[0].status).toBe('timeout');
    expect(aiLogs[0].errorCode).toBe('AI_SERVICE_TIMEOUT');
    expect(recommendations).toHaveLength(1);
    expect(recommendations[0].source).toBe('fallback_7d');
  });
});
