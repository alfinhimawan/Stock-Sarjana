const crypto = require('crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const { env } = require('../../src/config/env');
const { MAX_RECEIPT_BYTES } = require('../../src/config/constants');
const { createMockAiClient } = require('../../src/integrations/ai-service.mock.client');

function createW6Harness({ scanScenario = 'success' } = {}) {
  const aiLogs = [];
  const masterItems = [
    { id: 1, code: 'dada-tulang', name: 'Dada Tulang', category: 'ayam', unit: 'potong', sort_order: 1, is_active: true },
    { id: 2, code: 'paha-atas', name: 'Paha Atas', category: 'ayam', unit: 'potong', sort_order: 2, is_active: true },
    { id: 3, code: 'paha-bawah', name: 'Paha Bawah', category: 'ayam', unit: 'potong', sort_order: 3, is_active: true },
    { id: 4, code: 'sayap', name: 'Sayap', category: 'ayam', unit: 'potong', sort_order: 4, is_active: true },
    { id: 5, code: 'menthok', name: 'Menthok', category: 'ayam', unit: 'potong', sort_order: 5, is_active: true },
    { id: 6, code: 'dada-lembut', name: 'Dada Lembut', category: 'ayam', unit: 'potong', sort_order: 6, is_active: true },
  ];

  const itemRepository = {
    findAllActive: jest.fn(async () => masterItems),
  };

  const aiLogRepository = {
    create: jest.fn(async (data) => {
      const row = { id: crypto.randomUUID(), ...data, created_at: new Date().toISOString() };
      aiLogs.push(row);
      return row;
    }),
  };

  const aiClient = createMockAiClient({ scanScenario });

  const app = createApp({
    receiptDeps: {
      itemRepository,
      aiLogRepository,
      aiClient,
      getToday: () => '2026-12-08',
    },
  });

  return { app, aiLogs };
}

describe('Integration (W6/W7) — Scan Nota AI via ai-service', () => {
  const authToken = jwt.sign(
    { sub: '11111111-1111-4111-8111-111111111111', username: 'koordinator' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  const sampleJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

  test('menolak akses tanpa JWT (401) dan menolak tanpa file image (400)', async () => {
    const { app } = createW6Harness();

    const noAuth = await request(app).post('/api/v1/receipts/scan');
    expect(noAuth.status).toBe(401);

    const noFile = await request(app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`);
    expect(noFile.status).toBe(400);
    expect(noFile.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('mengembalikan draf 6 potongan ayam, membuang Tahu ke ignored_items, dan mencatat metadata sha256 di ai_request_logs (tanpa isi gambar)', async () => {
    const { app, aiLogs } = createW6Harness({ scanScenario: 'success' });

    const res = await request(app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', sampleJpeg, { filename: 'nota.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.ai_log_id).toBeDefined();
    expect(res.body.data.draft.supplier_name).toBe('Supplier Ayam Segar Kopma');
    expect(res.body.data.draft.receipt_date).toBe('2026-12-08');
    expect(res.body.data.draft.items.map((i) => i.item_name)).toEqual(['Paha Atas', 'Dada Tulang']);
    expect(res.body.data.draft.ignored_items).toEqual([
      { name: 'Tahu Putih', quantity: 80, total_price: 80000, reason: 'bukan_ayam' },
    ]);

    expect(aiLogs).toHaveLength(1);
    expect(aiLogs[0].feature).toBe('receipt_scan');
    expect(aiLogs[0].status).toBe('success');
    expect(aiLogs[0].requestMeta).toEqual({
      sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
      size_bytes: sampleJpeg.length,
      mime_type: 'image/jpeg',
    });
    expect(aiLogs[0].requestMeta.buffer).toBeUndefined();
  });

  test('menolak file non-gambar dengan 400 UNSUPPORTED_FILE_TYPE dan file > 5 MB dengan 400 FILE_TOO_LARGE', async () => {
    const { app } = createW6Harness();

    const pdfRes = await request(app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', Buffer.from('%PDF-1.4 fake'), {
        filename: 'nota.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(400);
    expect(pdfRes.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const oversized = Buffer.alloc(MAX_RECEIPT_BYTES + 1024, 0xff);
    const largeRes = await request(app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', oversized, { filename: 'besar.jpg', contentType: 'image/jpeg' });
    expect(largeRes.status).toBe(400);
    expect(largeRes.body.error.code).toBe('FILE_TOO_LARGE');
  });

  test('nota buram mengembalikan 422 RECEIPT_UNREADABLE dengan arahan isi manual & tercatat di ai_request_logs', async () => {
    const { app, aiLogs } = createW6Harness({ scanScenario: 'unreadable' });

    const res = await request(app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', sampleJpeg, { filename: 'buram.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('RECEIPT_UNREADABLE');
    expect(res.body.error.message.toLowerCase()).toContain('isi manual');
    expect(aiLogs).toHaveLength(1);
    expect(aiLogs[0].status).toBe('unreadable');
  });

  test('kuota AI habis mengembalikan 429 AI_QUOTA_EXCEEDED dan timeout mengembalikan 504 AI_SERVICE_TIMEOUT', async () => {
    const quotaHarness = createW6Harness({ scanScenario: 'quota' });
    const quotaRes = await request(quotaHarness.app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', sampleJpeg, { filename: 'nota.png', contentType: 'image/png' });
    expect(quotaRes.status).toBe(429);
    expect(quotaRes.body.error.code).toBe('AI_QUOTA_EXCEEDED');
    expect(quotaHarness.aiLogs[0].status).toBe('quota_exceeded');

    const timeoutHarness = createW6Harness({ scanScenario: 'timeout' });
    const timeoutRes = await request(timeoutHarness.app)
      .post('/api/v1/receipts/scan')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('image', sampleJpeg, { filename: 'nota.webp', contentType: 'image/webp' });
    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.error.code).toBe('AI_SERVICE_TIMEOUT');
    expect(timeoutHarness.aiLogs[0].status).toBe('timeout');
  });
});
