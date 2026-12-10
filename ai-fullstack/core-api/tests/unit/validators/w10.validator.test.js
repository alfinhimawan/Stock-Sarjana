const thresholdValidator = require('../../../src/validators/threshold.validator');
const opnameValidator = require('../../../src/validators/opname.validator');
const { todayWib, addDays } = require('../../../src/utils/date.util');

describe('Unit — Validators W10 (Threshold & Opname)', () => {
  const today = todayWib();
  const tomorrow = addDays(today, 1);

  describe('threshold.validator', () => {
    test('menerima key total atau item_id bilangan bulat positif dan min_stock >= 0', () => {
      expect(thresholdValidator.keyParams.params.validate({ key: 'total' }).error).toBeUndefined();
      expect(thresholdValidator.keyParams.params.validate({ key: '1' }).error).toBeUndefined();
      expect(thresholdValidator.update.body.validate({ min_stock: 0 }).error).toBeUndefined();
      expect(thresholdValidator.update.body.validate({ min_stock: 20 }).error).toBeUndefined();
    });

    test('menolak key tidak valid serta min_stock negatif/desimal/string/kosong', () => {
      for (const badKey of ['', '0', '-1', 'abc', 'total1']) {
        expect(thresholdValidator.keyParams.params.validate({ key: badKey }).error).toBeDefined();
      }
      for (const badBody of [{}, { min_stock: -5 }, { min_stock: 12.5 }, { min_stock: '20' }]) {
        expect(thresholdValidator.update.body.validate(badBody).error).toBeDefined();
      }
    });
  });

  describe('opname.validator', () => {
    test('menerima payload valid termasuk alias notes -> note', () => {
      const { value, error } = opnameValidator.create.body.validate(
        {
          opname_date: today,
          notes: 'Opname shift malam',
          items: [{ item_id: 1, physical_stock: 13 }],
        },
        { abortEarly: false, stripUnknown: true }
      );

      expect(error).toBeUndefined();
      expect(value.note).toBe('Opname shift malam');
      expect(value.items[0].physical_stock).toBe(13);
    });

    test('menolak physical_stock kosong/negatif/desimal/huruf, duplikat item_id, dan tanggal masa depan', () => {
      const invalidCases = [
        { opname_date: today, items: [{ item_id: 1 }] },
        { opname_date: today, items: [{ item_id: 1, physical_stock: null }] },
        { opname_date: today, items: [{ item_id: 1, physical_stock: -1 }] },
        { opname_date: today, items: [{ item_id: 1, physical_stock: 13.5 }] },
        { opname_date: today, items: [{ item_id: 1, physical_stock: '13' }] },
        { opname_date: tomorrow, items: [{ item_id: 1, physical_stock: 15 }] },
        {
          opname_date: today,
          items: [
            { item_id: 1, physical_stock: 10 },
            { item_id: 1, physical_stock: 12 },
          ],
        },
      ];

      for (const payload of invalidCases) {
        expect(
          opnameValidator.create.body.validate(payload, { abortEarly: false }).error
        ).toBeDefined();
      }
    });

    test('menolak batchId non-UUID', () => {
      expect(opnameValidator.batchIdParams.params.validate({ batchId: 'bukan-uuid' }).error).toBeDefined();
    });
  });
});
