const stockInValidator = require('../../../src/validators/stock-in.validator');
const stockOutValidator = require('../../../src/validators/stock-out.validator');
const openingValidator = require('../../../src/validators/opening.validator');
const { todayWib, addDays } = require('../../../src/utils/date.util');

describe('Unit — Validators Stok W9 (Joi)', () => {
  const today = todayWib();
  const tomorrow = addDays(today, 1);

  test('stock-in menerima payload valid 50 potong / Rp750.000', () => {
    const { value, error } = stockInValidator.create.body.validate(
      {
        entry_date: today,
        supplier_name: 'Supplier Utama AGS',
        source: 'manual',
        items: [{ item_id: 1, quantity: 50, total_price: 750000 }],
      },
      { abortEarly: false, stripUnknown: true }
    );

    expect(error).toBeUndefined();
    expect(value.items[0]).toEqual({ item_id: 1, quantity: 50, total_price: 750000 });
  });

  test('stock-in menolak quantity 0, negatif, desimal, huruf, total_price negatif, duplikat item_id, dan tanggal masa depan', () => {
    const invalidCases = [
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 0, total_price: 1000 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: -5, total_price: 1000 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 12.5, total_price: 1000 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 'abc', total_price: 1000 }] },
      { entry_date: today, source: 'manual', items: [{ item_id: 1, quantity: 10, total_price: -100 }] },
      {
        entry_date: today,
        source: 'manual',
        items: [
          { item_id: 1, quantity: 10, total_price: 100000 },
          { item_id: 1, quantity: 5, total_price: 50000 },
        ],
      },
      { entry_date: tomorrow, source: 'manual', items: [{ item_id: 1, quantity: 10, total_price: 100000 }] },
      {
        entry_date: today,
        source: 'manual',
        ai_log_id: '11111111-1111-4111-8111-111111111111',
        items: [{ item_id: 1, quantity: 10, total_price: 100000 }],
      },
    ];

    for (const payload of invalidCases) {
      const { error } = stockInValidator.create.body.validate(payload, { abortEarly: false });
      expect(error).toBeDefined();
    }
  });

  test('stock-out menolak shift selain 1 atau 2, item_id duplikat, dan tanggal masa depan', () => {
    const invalidCases = [
      { usage_date: today, shift: 3, items: [{ item_id: 1, quantity: 10 }] },
      { usage_date: today, shift: '1', items: [{ item_id: 1, quantity: 10 }] },
      { usage_date: tomorrow, shift: 1, items: [{ item_id: 1, quantity: 10 }] },
      {
        usage_date: today,
        shift: 2,
        items: [
          { item_id: 2, quantity: 5 },
          { item_id: 2, quantity: 10 },
        ],
      },
    ];

    for (const payload of invalidCases) {
      const { error } = stockOutValidator.create.body.validate(payload, { abortEarly: false });
      expect(error).toBeDefined();
    }
  });

  test('opening validator menerima stok awal 0 dan menolak negatif/tanggal masa depan', () => {
    const okRes = openingValidator.upsert.body.validate({
      effective_date: today,
      items: [{ item_id: 1, quantity: 0 }],
    });
    expect(okRes.error).toBeUndefined();

    const badRes = openingValidator.upsert.body.validate({
      effective_date: tomorrow,
      items: [{ item_id: 1, quantity: -1 }],
    });
    expect(badRes.error).toBeDefined();
  });

  test('query list menolak date_from lebih besar dari date_to', () => {
    const { error } = stockInValidator.list.query.validate({
      date_from: '2026-12-06',
      date_to: '2026-12-01',
    });
    expect(error).toBeDefined();
  });
});
