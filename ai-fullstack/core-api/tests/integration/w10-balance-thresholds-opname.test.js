const crypto = require('crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const { env } = require('../../src/config/env');
const { todayWib } = require('../../src/utils/date.util');

function createW10Harness() {
  const items = [
    { id: 1, code: 'dada-tulang', name: 'Dada Tulang', category: 'ayam', unit: 'potong', sort_order: 1, is_active: true },
    { id: 2, code: 'paha-atas', name: 'Paha Atas', category: 'ayam', unit: 'potong', sort_order: 2, is_active: true },
    { id: 3, code: 'paha-bawah', name: 'Paha Bawah', category: 'ayam', unit: 'potong', sort_order: 3, is_active: true },
    { id: 4, code: 'sayap', name: 'Sayap', category: 'ayam', unit: 'potong', sort_order: 4, is_active: true },
    { id: 5, code: 'menthok', name: 'Menthok', category: 'ayam', unit: 'potong', sort_order: 5, is_active: true },
    { id: 6, code: 'dada-lembut', name: 'Dada Lembut', category: 'ayam', unit: 'potong', sort_order: 6, is_active: true },
  ];

  // Seed default DS: Total 100; 23/22/23/21/13/10
  const thresholds = [
    { id: 1, scope: 'total', item_id: null, item_code: null, item_name: null, min_stock: 100, ds_default_value: 100, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 2, scope: 'item', item_id: 1, item_code: 'dada-tulang', item_name: 'Dada Tulang', min_stock: 23, ds_default_value: 23, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 3, scope: 'item', item_id: 2, item_code: 'paha-atas', item_name: 'Paha Atas', min_stock: 22, ds_default_value: 22, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 4, scope: 'item', item_id: 3, item_code: 'paha-bawah', item_name: 'Paha Bawah', min_stock: 23, ds_default_value: 23, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 5, scope: 'item', item_id: 4, item_code: 'sayap', item_name: 'Sayap', min_stock: 21, ds_default_value: 21, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 6, scope: 'item', item_id: 5, item_code: 'menthok', item_name: 'Menthok', min_stock: 13, ds_default_value: 13, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
    { id: 7, scope: 'item', item_id: 6, item_code: 'dada-lembut', item_name: 'Dada Lembut', min_stock: 10, ds_default_value: 10, source: 'ds_default', updated_by: null, updated_at: '2026-12-08T00:00:00.000Z' },
  ];

  const openings = new Map();
  const stockOuts = [];
  const opnameRows = [];
  let seq = 1;

  const mockClient = { tx: true };
  const withTransaction = jest.fn(async (cb) => cb(mockClient));

  const itemRepository = {
    findAllActive: jest.fn(async () => items),
    findByIds: jest.fn(async (ids) => items.filter((i) => ids.includes(i.id))),
    lockByIdsForUpdate: jest.fn(async (ids) => items.filter((i) => ids.includes(i.id))),
  };

  const stockOpeningRepository = {
    findAll: jest.fn(async () =>
      items.map((item) => {
        const op = openings.get(item.id);
        return {
          item_id: item.id,
          item_code: item.code,
          item_name: item.name,
          unit: item.unit,
          sort_order: item.sort_order,
          quantity: op ? op.quantity : 0,
          effective_date: op ? op.effective_date : null,
        };
      })
    ),
    upsertOne: jest.fn(async ({ itemId, quantity, effectiveDate, createdBy }) => {
      const record = { item_id: itemId, quantity, effective_date: effectiveDate, created_by: createdBy };
      openings.set(itemId, record);
      return record;
    }),
  };

  const stockOutRepository = {
    createHeader: jest.fn(async ({ usageDate, shift, note, isDummy, createdBy }) => {
      const record = {
        id: crypto.randomUUID(),
        usage_date: usageDate,
        shift,
        note,
        is_dummy: isDummy,
        created_by: createdBy,
        created_at: new Date(Date.UTC(2026, 11, 8, 1, 0, seq++)).toISOString(),
        items: [],
      };
      stockOuts.push(record);
      return record;
    }),
    createItem: jest.fn(async ({ stockOutId, itemId, quantity }) => {
      const header = stockOuts.find((s) => s.id === stockOutId);
      const line = { id: header.items.length + 1, item_id: itemId, quantity };
      header.items.push(line);
      return line;
    }),
    findById: jest.fn(async (id) => stockOuts.find((s) => s.id === id) || null),
  };

  const stockMovementRepository = {
    getBalanceAggregates: jest.fn(async () =>
      items.map((item) => {
        const op = openings.get(item.id);
        const eff = op ? op.effective_date : null;
        const totalOut = stockOuts
          .filter((s) => !eff || s.usage_date >= eff)
          .flatMap((s) => s.items)
          .filter((line) => line.item_id === item.id)
          .reduce((acc, line) => acc + line.quantity, 0);
        return {
          item_id: item.id,
          item_code: item.code,
          item_name: item.name,
          unit: item.unit,
          sort_order: item.sort_order,
          opening_qty: op ? op.quantity : 0,
          effective_date: eff,
          total_in_qty: 0,
          total_out_qty: totalOut,
        };
      })
    ),
  };

  const thresholdRepository = {
    findAll: jest.fn(async () => thresholds.map((t) => ({ ...t }))),
    updateMinStock: jest.fn(async ({ scope, itemId, minStock, updatedBy }) => {
      const target = thresholds.find((t) => t.scope === scope && t.item_id === itemId);
      if (!target) return null;
      target.min_stock = minStock;
      target.source = 'manual';
      target.updated_by = updatedBy;
      target.updated_at = new Date().toISOString();
      return { ...target };
    }),
    resetToDsDefault: jest.fn(async ({ scope, itemId, updatedBy }) => {
      const target = thresholds.find((t) => t.scope === scope && t.item_id === itemId);
      if (!target) return null;
      target.min_stock = target.ds_default_value;
      target.source = 'ds_default';
      target.updated_by = updatedBy;
      target.updated_at = new Date().toISOString();
      return { ...target };
    }),
  };

  const opnameRepository = {
    createOne: jest.fn(async (data) => {
      const item = items.find((i) => i.id === data.itemId);
      const row = {
        id: crypto.randomUUID(),
        batch_id: data.batchId,
        item_id: data.itemId,
        item_code: item.code,
        item_name: item.name,
        unit: item.unit,
        opname_date: data.opnameDate,
        system_stock: data.systemStock,
        physical_stock: data.physicalStock,
        difference: data.difference,
        status: data.status,
        note: data.note,
        created_by: data.createdBy,
        created_at: new Date(Date.UTC(2026, 11, 8, 2, 0, seq++)).toISOString(),
      };
      opnameRows.push(row);
      return row;
    }),
    findByBatchId: jest.fn(async (batchId) => opnameRows.filter((r) => r.batch_id === batchId)),
    findBatchesPaginated: jest.fn(async ({ limit, offset }) => {
      const byBatch = new Map();
      for (const r of opnameRows) {
        const curr = byBatch.get(r.batch_id) || {
          batch_id: r.batch_id,
          opname_date: r.opname_date,
          item_count: 0,
          unbalanced_count: 0,
          note: r.note,
          created_by: r.created_by,
          created_at: r.created_at,
        };
        curr.item_count += 1;
        if (r.status === 'tidak_balance') curr.unbalanced_count += 1;
        byBatch.set(r.batch_id, curr);
      }
      const list = Array.from(byBatch.values()).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      return {
        rows: list.slice(offset, offset + limit),
        total: list.length,
      };
    }),
  };

  const app = createApp({
    stockDeps: {
      withTransaction,
      itemRepository,
      stockOpeningRepository,
      stockMovementRepository,
      thresholdRepository,
    },
    stockOutDeps: {
      withTransaction,
      itemRepository,
      stockOutRepository,
      stockMovementRepository,
    },
    thresholdDeps: {
      thresholdRepository,
    },
    opnameDeps: {
      withTransaction,
      itemRepository,
      stockMovementRepository,
      opnameRepository,
    },
  });

  return { app };
}

describe('Integration (W10) — Sisa Stok, Ambang Dinamis DS, Peringatan Minimum, & Opname', () => {
  const today = todayWib();
  const authToken = jwt.sign(
    { sub: '11111111-1111-4111-8111-111111111111', username: 'koordinator' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  test('seluruh endpoint P4 menolak akses tanpa token JWT (401 UNAUTHENTICATED)', async () => {
    const { app } = createW10Harness();
    const randomBatch = crypto.randomUUID();

    const endpoints = [
      ['get', '/api/v1/stock/balance'],
      ['get', '/api/v1/thresholds'],
      ['patch', '/api/v1/thresholds/total'],
      ['post', '/api/v1/thresholds/total/reset'],
      ['post', '/api/v1/opname'],
      ['get', '/api/v1/opname'],
      ['get', `/api/v1/opname/${randomBatch}`],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  test('Skenario W10 Peringatan: min 20, sisa 25 aman -> keluar 10 (sisa 15) memicu alert -> reset kembali ke default DS', async () => {
    const { app } = createW10Harness();

    // 1. Cek default DS cocok (100 total; 23/22/23/21/13/10 per potongan)
    const initThresholds = await request(app)
      .get('/api/v1/thresholds')
      .set('Authorization', `Bearer ${authToken}`);
    expect(initThresholds.status).toBe(200);
    expect(initThresholds.body.data.total.min_stock).toBe(100);
    expect(initThresholds.body.data.items.map((t) => t.min_stock)).toEqual([23, 22, 23, 21, 13, 10]);

    // 2. Ubah ambang item 1 (Dada Tulang) ke 20 (skenario Project Plan)
    const patchRes = await request(app)
      .patch('/api/v1/thresholds/1')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ min_stock: 20 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.min_stock).toBe(20);
    expect(patchRes.body.data.ds_default_value).toBe(23);
    expect(patchRes.body.data.source).toBe('manual');

    // 3. Set stok awal semua potongan di atas ambang (item 1 = 25, total = 150)
    await request(app)
      .put('/api/v1/stock/opening')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        effective_date: today,
        items: [
          { item_id: 1, quantity: 25 },
          { item_id: 2, quantity: 30 },
          { item_id: 3, quantity: 30 },
          { item_id: 4, quantity: 25 },
          { item_id: 5, quantity: 20 },
          { item_id: 6, quantity: 20 },
        ],
      });

    // Saat sisa item 1 = 25 (>= 20) dan total = 150 (>= 100): tidak ada peringatan
    const balanceSafe = await request(app)
      .get('/api/v1/stock/balance')
      .set('Authorization', `Bearer ${authToken}`);
    expect(balanceSafe.status).toBe(200);
    expect(balanceSafe.body.data.total).toEqual({
      balance: 150,
      min_stock: 100,
      is_below_min: false,
    });
    expect(balanceSafe.body.data.items[0].is_below_min).toBe(false);
    expect(balanceSafe.body.data.alerts).toEqual([]);

    // 4. Keluar 10 potong pada item 1 -> sisa menjadi 15 (< 20) -> memicu peringatan!
    await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 1,
        items: [{ item_id: 1, quantity: 10 }],
      });

    const balanceAlert = await request(app)
      .get('/api/v1/stock/balance')
      .set('Authorization', `Bearer ${authToken}`);
    expect(balanceAlert.status).toBe(200);
    expect(balanceAlert.body.data.items[0]).toMatchObject({
      item_id: 1,
      name: 'Dada Tulang',
      balance: 15,
      min_stock: 20,
      is_below_min: true,
    });
    expect(balanceAlert.body.data.alerts).toHaveLength(1);
    expect(balanceAlert.body.data.alerts[0]).toMatchObject({
      scope: 'item',
      item_id: 1,
      balance: 15,
      min_stock: 20,
    });

    // 5. Reset ambang item 1 kembali ke default DS (23)
    const resetRes = await request(app)
      .post('/api/v1/thresholds/1/reset')
      .set('Authorization', `Bearer ${authToken}`);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.min_stock).toBe(23);
    expect(resetRes.body.data.source).toBe('ds_default');
  });

  test('Skenario W10 Opname: sistem 15 -> fisik 13 (-2 tidak_balance), fisik 15 (balance), kosong (400), saldo tetap 15', async () => {
    const { app } = createW10Harness();

    await request(app)
      .put('/api/v1/stock/opening')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        effective_date: today,
        items: [{ item_id: 1, quantity: 15 }],
      });

    // Opname 1: fisik 13 -> selisih -2 tidak_balance
    const opnameDiffRes = await request(app)
      .post('/api/v1/opname')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        opname_date: today,
        note: 'Cek fisik sore',
        items: [{ item_id: 1, physical_stock: 13 }],
      });

    expect(opnameDiffRes.status).toBe(201);
    expect(opnameDiffRes.body.data.items[0]).toMatchObject({
      item_id: 1,
      system_stock: 15,
      physical_stock: 13,
      difference: -2,
      status: 'tidak_balance',
    });

    // Pastikan saldo sistem TIDAK berubah (tetap 15)
    const balanceAfterOpname = await request(app)
      .get('/api/v1/stock/balance')
      .set('Authorization', `Bearer ${authToken}`);
    expect(balanceAfterOpname.body.data.items[0].balance).toBe(15);

    // Opname 2: fisik 15 -> selisih 0 balance
    const opnameOkRes = await request(app)
      .post('/api/v1/opname')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        opname_date: today,
        notes: 'Cek ulang cocok',
        items: [{ item_id: 1, physical_stock: 15 }],
      });
    expect(opnameOkRes.status).toBe(201);
    expect(opnameOkRes.body.data.items[0]).toMatchObject({
      system_stock: 15,
      physical_stock: 15,
      difference: 0,
      status: 'balance',
    });

    // Opname input fisik kosong atau negatif -> 400 VALIDATION_ERROR
    const badEmpty = await request(app)
      .post('/api/v1/opname')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ opname_date: today, items: [{ item_id: 1 }] });
    expect(badEmpty.status).toBe(400);
    expect(badEmpty.body.error.code).toBe('VALIDATION_ERROR');

    const badNeg = await request(app)
      .post('/api/v1/opname')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ opname_date: today, items: [{ item_id: 1, physical_stock: -2 }] });
    expect(badNeg.status).toBe(400);
    expect(badNeg.body.error.code).toBe('VALIDATION_ERROR');

    // Riwayat & detail batch opname
    const listRes = await request(app)
      .get('/api/v1/opname?page=1&limit=10')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta).toEqual({ page: 1, limit: 10, total: 2 });

    const detailRes = await request(app)
      .get(`/api/v1/opname/${opnameDiffRes.body.data.batch_id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.batch_id).toBe(opnameDiffRes.body.data.batch_id);

    // 404 untuk batchId yang tidak ditemukan & 404 untuk PUT/DELETE (append-only)
    const notFound = await request(app)
      .get(`/api/v1/opname/${crypto.randomUUID()}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(notFound.status).toBe(404);

    const deleteNotAllowed = await request(app)
      .delete(`/api/v1/opname/${opnameDiffRes.body.data.batch_id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(deleteNotAllowed.status).toBe(404);
  });
});
