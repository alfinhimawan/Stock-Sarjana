const crypto = require('crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const { env } = require('../../src/config/env');
const { todayWib, addDays } = require('../../src/utils/date.util');

function createInMemoryStockHarness() {
  const items = [
    { id: 1, code: 'dada-tulang', name: 'Dada Tulang', category: 'ayam', unit: 'potong', sort_order: 1, is_active: true },
    { id: 2, code: 'paha-atas', name: 'Paha Atas', category: 'ayam', unit: 'potong', sort_order: 2, is_active: true },
    { id: 3, code: 'paha-bawah', name: 'Paha Bawah', category: 'ayam', unit: 'potong', sort_order: 3, is_active: true },
    { id: 4, code: 'sayap', name: 'Sayap', category: 'ayam', unit: 'potong', sort_order: 4, is_active: true },
    { id: 5, code: 'menthok', name: 'Menthok', category: 'ayam', unit: 'potong', sort_order: 5, is_active: true },
    { id: 6, code: 'dada-lembut', name: 'Dada Lembut', category: 'ayam', unit: 'potong', sort_order: 6, is_active: true },
  ];

  const openings = new Map();
  const stockIns = [];
  const stockOuts = [];
  let seqTimestamp = 1;

  const mockClient = { tx: true };
  const withTransaction = jest.fn(async (cb) => cb(mockClient));

  const itemRepository = {
    findAllActive: jest.fn(async () => items),
    findById: jest.fn(async (id) => items.find((i) => i.id === id) || null),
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
      const record = {
        item_id: itemId,
        quantity,
        effective_date: effectiveDate,
        created_by: createdBy,
      };
      openings.set(itemId, record);
      return record;
    }),
  };

  const stockInRepository = {
    createHeader: jest.fn(async ({ entryDate, supplierName, source, aiLogId, note, isDummy, createdBy }) => {
      const id = crypto.randomUUID();
      const record = {
        id,
        entry_date: entryDate,
        supplier_name: supplierName,
        source,
        ai_log_id: aiLogId,
        note,
        is_dummy: isDummy,
        created_by: createdBy,
        created_at: new Date(Date.UTC(2026, 11, 6, 1, 0, seqTimestamp++)).toISOString(),
        items: [],
      };
      stockIns.push(record);
      return record;
    }),
    createItem: jest.fn(async ({ stockInId, itemId, quantity, totalPrice }) => {
      const header = stockIns.find((s) => s.id === stockInId);
      const item = items.find((i) => i.id === itemId);
      const line = {
        id: header.items.length + 1,
        item_id: itemId,
        item_code: item.code,
        item_name: item.name,
        unit: item.unit,
        quantity,
        total_price: totalPrice,
      };
      header.items.push(line);
      return line;
    }),
    findById: jest.fn(async (id) => stockIns.find((s) => s.id === id) || null),
    findPaginated: jest.fn(async ({ limit, offset }) => ({
      rows: stockIns.slice(offset, offset + limit).map((s) => ({
        ...s,
        total_quantity: s.items.reduce((acc, i) => acc + i.quantity, 0),
        total_price: s.items.reduce((acc, i) => acc + i.total_price, 0),
      })),
      total: stockIns.length,
    })),
    getSummary: jest.fn(async ({ groupBy }) => {
      const groups = new Map();
      for (const s of stockIns.filter((row) => !row.is_dummy)) {
        const period = groupBy === 'month' ? s.entry_date.slice(0, 7) : s.entry_date;
        const curr = groups.get(period) || { period, transaction_count: 0, total_quantity: 0, total_price: 0 };
        curr.transaction_count += 1;
        curr.total_quantity += s.items.reduce((acc, i) => acc + i.quantity, 0);
        curr.total_price += s.items.reduce((acc, i) => acc + i.total_price, 0);
        groups.set(period, curr);
      }
      return Array.from(groups.values());
    }),
  };

  const stockOutRepository = {
    createHeader: jest.fn(async ({ usageDate, shift, note, isDummy, createdBy }) => {
      const id = crypto.randomUUID();
      const record = {
        id,
        usage_date: usageDate,
        shift,
        note,
        is_dummy: isDummy,
        created_by: createdBy,
        created_at: new Date(Date.UTC(2026, 11, 6, 1, 0, seqTimestamp++)).toISOString(),
        items: [],
      };
      stockOuts.push(record);
      return record;
    }),
    createItem: jest.fn(async ({ stockOutId, itemId, quantity }) => {
      const header = stockOuts.find((s) => s.id === stockOutId);
      const item = items.find((i) => i.id === itemId);
      const line = {
        id: header.items.length + 1,
        item_id: itemId,
        item_code: item.code,
        item_name: item.name,
        unit: item.unit,
        quantity,
      };
      header.items.push(line);
      return line;
    }),
    findById: jest.fn(async (id) => stockOuts.find((s) => s.id === id) || null),
    findPaginated: jest.fn(async ({ limit, offset }) => ({
      rows: stockOuts.slice(offset, offset + limit).map((s) => ({
        ...s,
        total_quantity: s.items.reduce((acc, i) => acc + i.quantity, 0),
      })),
      total: stockOuts.length,
    })),
  };

  const stockMovementRepository = {
    getBalanceAggregates: jest.fn(async () =>
      items.map((item) => {
        const op = openings.get(item.id);
        const eff = op ? op.effective_date : null;
        const totalIn = stockIns
          .filter((s) => !eff || s.entry_date >= eff)
          .flatMap((s) => s.items)
          .filter((line) => line.item_id === item.id)
          .reduce((acc, line) => acc + line.quantity, 0);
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
          total_in_qty: totalIn,
          total_out_qty: totalOut,
        };
      })
    ),
    findMovementsPaginated: jest.fn(async ({ limit, offset }) => {
      const combined = [
        ...stockIns.flatMap((s) =>
          s.items.map((line) => ({
            transaction_id: s.id,
            movement_type: 'in',
            movement_date: s.entry_date,
            item_id: line.item_id,
            item_name: line.item_name,
            quantity: line.quantity,
            total_price: line.total_price,
            shift: null,
            source: s.source,
            supplier_name: s.supplier_name,
            note: s.note,
            created_at: s.created_at,
          }))
        ),
        ...stockOuts.flatMap((s) =>
          s.items.map((line) => ({
            transaction_id: s.id,
            movement_type: 'out',
            movement_date: s.usage_date,
            item_id: line.item_id,
            item_name: line.item_name,
            quantity: line.quantity,
            total_price: null,
            shift: s.shift,
            source: null,
            supplier_name: null,
            note: s.note,
            created_at: s.created_at,
          }))
        ),
      ].sort((a, b) => b.created_at.localeCompare(a.created_at));

      return {
        rows: combined.slice(offset, offset + limit),
        total: combined.length,
      };
    }),
  };

  const dsUsageRepository = {
    findRecentUnifiedUsage: jest.fn(async ({ beforeOrOnDate, limit }) => [
      {
        tanggal: beforeOrOnDate,
        pemakaian_ayam: 240,
        sumber: 'data_science',
        periode_akademik: 'Kuliah Aktif',
        is_kuliah_aktif: 1,
        is_akhir_pekan: 0,
        is_libur_nasional_cuti: 0,
        is_libur_semester: 0,
      },
      {
        tanggal: addDays(beforeOrOnDate, -1),
        pemakaian_ayam: 0,
        sumber: 'data_science',
        periode_akademik: 'Akhir Pekan',
        is_kuliah_aktif: 0,
        is_akhir_pekan: 1,
        is_libur_nasional_cuti: 0,
        is_libur_semester: 0,
      },
    ].slice(0, limit)),
  };

  const app = createApp({
    itemDeps: { itemRepository },
    stockDeps: {
      withTransaction,
      itemRepository,
      stockOpeningRepository,
      stockMovementRepository,
      dsUsageRepository,
    },
    stockInDeps: {
      withTransaction,
      itemRepository,
      stockInRepository,
    },
    stockOutDeps: {
      withTransaction,
      itemRepository,
      stockOutRepository,
      stockMovementRepository,
    },
  });

  return {
    app,
    withTransaction,
    itemRepository,
    stockMovementRepository,
  };
}

describe('Integration (W9) — Items, Stok Awal, Stok Masuk, Stok Keluar Terkunci, & Movements', () => {
  const today = todayWib();
  const tomorrow = addDays(today, 1);
  const authToken = jwt.sign(
    { sub: '11111111-1111-4111-8111-111111111111', username: 'koordinator' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  test('seluruh endpoint P3 menolak akses tanpa token JWT (401 UNAUTHENTICATED)', async () => {
    const { app } = createInMemoryStockHarness();

    const endpoints = [
      ['get', '/api/v1/items'],
      ['get', '/api/v1/stock/opening'],
      ['put', '/api/v1/stock/opening'],
      ['post', '/api/v1/stock-in'],
      ['get', '/api/v1/stock-in'],
      ['get', '/api/v1/stock-in/summary'],
      ['post', '/api/v1/stock-out'],
      ['get', '/api/v1/stock-out'],
      ['get', '/api/v1/stock/movements'],
      ['get', '/api/v1/stock/usage-history'],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  test('GET /api/v1/items mengembalikan 6 potongan ayam resmi urut sort_order', async () => {
    const { app } = createInMemoryStockHarness();

    const res = await request(app)
      .get('/api/v1/items')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(6);
    expect(res.body.data.map((i) => i.name)).toEqual([
      'Dada Tulang',
      'Paha Atas',
      'Paha Bawah',
      'Sayap',
      'Menthok',
      'Dada Lembut',
    ]);
  });

  test('Skenario W9: stok masuk 50 potong/Rp750.000 tersimpan, ringkasan & detail bekerja, input tidak valid ditolak 400', async () => {
    const { app } = createInMemoryStockHarness();

    const createRes = await request(app)
      .post('/api/v1/stock-in')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        entry_date: today,
        supplier_name: 'Supplier Ayam Kopma',
        source: 'manual',
        items: [{ item_id: 1, quantity: 50, total_price: 750000 }],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.items[0].quantity).toBe(50);
    expect(createRes.body.data.items[0].total_price).toBe(750000);

    const detailRes = await request(app)
      .get(`/api/v1/stock-in/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.id).toBe(createRes.body.data.id);

    // Pastikan /summary tidak tertangkap route /:id
    const summaryRes = await request(app)
      .get('/api/v1/stock-in/summary?group_by=day')
      .set('Authorization', `Bearer ${authToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totals).toEqual({
      transaction_count: 1,
      total_quantity: 50,
      total_price: 750000,
    });

    // Tolak input kosong, 0, negatif, huruf, dan tanggal masa depan
    const badPayloads = [
      {},
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 0, total_price: 0 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: -10, total_price: 0 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 'lima-puluh', total_price: 0 }] },
      { entry_date: tomorrow, source: 'manual', items: [{ item_id: 1, quantity: 50, total_price: 750000 }] },
    ];

    for (const payload of badPayloads) {
      const badRes = await request(app)
        .post('/api/v1/stock-in')
        .set('Authorization', `Bearer ${authToken}`)
        .send(payload);
      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(badRes.body.error.details)).toBe(true);
    }
  });

  test('Skenario W9: sisa 50 -> keluar 30 (sisa 20) -> keluar 60 ditolak 400 INSUFFICIENT_STOCK dengan sisa terkini & lock FOR UPDATE', async () => {
    const { app, withTransaction, itemRepository } = createInMemoryStockHarness();

    await request(app)
      .post('/api/v1/stock-in')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        entry_date: today,
        source: 'manual',
        items: [{ item_id: 1, quantity: 50, total_price: 750000 }],
      });

    const outOk = await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 1,
        items: [{ item_id: 1, quantity: 30 }],
      });

    expect(outOk.status).toBe(201);
    expect(withTransaction).toHaveBeenCalled();
    expect(itemRepository.lockByIdsForUpdate).toHaveBeenCalledWith([1], { tx: true });

    const outRejected = await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 2,
        items: [{ item_id: 1, quantity: 60 }],
      });

    expect(outRejected.status).toBe(400);
    expect(outRejected.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(outRejected.body.error.message).toContain('20');
    expect(outRejected.body.error.details).toEqual({
      item_id: 1,
      current_stock: 20,
      requested: 60,
    });
  });

  test('Skenario W9: stok awal 20, masuk 50, keluar 30 lalu keluar 25 -> sisa akhir tepat 15 & movements urut waktu input', async () => {
    const { app } = createInMemoryStockHarness();

    const openingRes = await request(app)
      .put('/api/v1/stock/opening')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        effective_date: today,
        items: [{ item_id: 1, quantity: 20 }],
      });
    expect(openingRes.status).toBe(200);

    await request(app)
      .post('/api/v1/stock-in')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        entry_date: today,
        source: 'manual',
        items: [{ item_id: 1, quantity: 50, total_price: 750000 }],
      });

    const out1 = await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 1,
        items: [{ item_id: 1, quantity: 30 }],
      });
    expect(out1.status).toBe(201);

    const out2 = await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 2,
        items: [{ item_id: 1, quantity: 25 }],
      });
    expect(out2.status).toBe(201);

    // Verifikasi sisa akhir = 15: keluar 16 harus ditolak dengan current_stock 15
    const checkOverflow = await request(app)
      .post('/api/v1/stock-out')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        usage_date: today,
        shift: 2,
        items: [{ item_id: 1, quantity: 16 }],
      });
    expect(checkOverflow.status).toBe(400);
    expect(checkOverflow.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(checkOverflow.body.error.details.current_stock).toBe(15);

    // Riwayat movements gabungan terurut waktu input terbaru dulu
    const movementsRes = await request(app)
      .get('/api/v1/stock/movements?page=1&limit=10')
      .set('Authorization', `Bearer ${authToken}`);
    expect(movementsRes.status).toBe(200);
    expect(movementsRes.body.meta).toEqual({ page: 1, limit: 10, total: 3 });
    expect(movementsRes.body.data.map((m) => `${m.movement_type}:${m.quantity}`)).toEqual([
      'out:25',
      'out:30',
      'in:50',
    ]);
  });

  test('transaksi bersifat append-only (tidak ada PUT/DELETE) dan ID tidak ada mengembalikan 404', async () => {
    const { app } = createInMemoryStockHarness();
    const randomId = crypto.randomUUID();

    const notFoundIn = await request(app)
      .get(`/api/v1/stock-in/${randomId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(notFoundIn.status).toBe(404);

    const notFoundOut = await request(app)
      .get(`/api/v1/stock-out/${randomId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(notFoundOut.status).toBe(404);

    const deleteIn = await request(app)
      .delete(`/api/v1/stock-in/${randomId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(deleteIn.status).toBe(404);

    const putOut = await request(app)
      .put(`/api/v1/stock-out/${randomId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(putOut.status).toBe(404);
  });

  test('GET /api/v1/stock/usage-history mengembalikan seri pemakaian harian ASC & menolak parameter tidak valid', async () => {
    const { app } = createInMemoryStockHarness();

    const okRes = await request(app)
      .get('/api/v1/stock/usage-history?days=30')
      .set('Authorization', `Bearer ${authToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.days_requested).toBe(30);
    expect(okRes.body.data.items).toHaveLength(2);
    // Urutan ASC (tanggal lebih lama di indeks 0)
    expect(okRes.body.data.items[0].date < okRes.body.data.items[1].date).toBe(true);
    expect(okRes.body.data.items[1].usage).toBe(240);
    expect(okRes.body.data.items[1].is_academic_active).toBe(true);

    const invalidRes = await request(app)
      .get('/api/v1/stock/usage-history?days=9999')
      .set('Authorization', `Bearer ${authToken}`);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
