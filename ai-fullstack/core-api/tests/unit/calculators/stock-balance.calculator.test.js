const {
  calculateItemBalance,
  calculateBalancesFromAggregates,
  calculateItemBalanceFromTransactions,
  findInsufficientStock,
} = require('../../../src/services/calculators/stock-balance.calculator');

describe('Unit — stock-balance.calculator', () => {
  test('skenario Project Plan: awal 20, masuk 50, keluar 30 + 25 = 55 menghasilkan sisa 15', () => {
    expect(calculateItemBalance({ opening_qty: 20, total_in_qty: 50, total_out_qty: 55 })).toBe(15);

    const fromTx = calculateItemBalanceFromTransactions({
      opening: { quantity: 20, effective_date: '2026-12-01' },
      stockIns: [{ entry_date: '2026-12-02', quantity: 50 }],
      stockOuts: [
        { usage_date: '2026-12-02', quantity: 30 },
        { usage_date: '2026-12-03', quantity: 25 },
      ],
    });
    expect(fromTx).toBe(15);
  });

  test('mengabaikan transaksi sebelum effective_date dan menganggap potongan tanpa stok awal = 0', () => {
    const withEffectiveDate = calculateItemBalanceFromTransactions({
      opening: { quantity: 20, effective_date: '2026-12-05' },
      stockIns: [
        { entry_date: '2026-12-04', quantity: 100 }, // diabaikan (< effective_date)
        { entry_date: '2026-12-05', quantity: 50 },
      ],
      stockOuts: [
        { usage_date: '2026-12-04', quantity: 10 }, // diabaikan (< effective_date)
        { usage_date: '2026-12-06', quantity: 30 },
      ],
    });
    expect(withEffectiveDate).toBe(40);

    const withoutOpening = calculateItemBalanceFromTransactions({
      opening: null,
      stockIns: [{ entry_date: '2026-12-05', quantity: 50 }],
      stockOuts: [{ usage_date: '2026-12-06', quantity: 30 }],
    });
    expect(withoutOpening).toBe(20);
  });

  test('menghitung sisa per 6 potongan ayam dan total agregat dengan tepat', () => {
    const result = calculateBalancesFromAggregates([
      { item_id: 1, item_code: 'dada-tulang', item_name: 'Dada Tulang', unit: 'potong', opening_qty: 20, total_in_qty: 50, total_out_qty: 55 },
      { item_id: 2, item_code: 'paha-atas', item_name: 'Paha Atas', unit: 'potong', opening_qty: 0, total_in_qty: 40, total_out_qty: 10 },
      { item_id: 3, item_code: 'paha-bawah', item_name: 'Paha Bawah', unit: 'potong', opening_qty: 10, total_in_qty: 20, total_out_qty: 5 },
      { item_id: 4, item_code: 'sayap', item_name: 'Sayap', unit: 'potong', opening_qty: 0, total_in_qty: 30, total_out_qty: 10 },
      { item_id: 5, item_code: 'menthok', item_name: 'Menthok', unit: 'potong', opening_qty: 5, total_in_qty: 15, total_out_qty: 10 },
      { item_id: 6, item_code: 'dada-lembut', item_name: 'Dada Lembut', unit: 'potong', opening_qty: 0, total_in_qty: 20, total_out_qty: 5 },
    ]);

    expect(result.items.map((i) => i.balance)).toEqual([15, 30, 25, 20, 10, 15]);
    expect(result.total).toBe(115);
  });

  test('findInsufficientStock mendeteksi kekurangan stok dan menerima sisa pas 0', () => {
    const balances = new Map([
      [1, 20],
      [2, 15],
    ]);

    expect(findInsufficientStock(balances, [{ item_id: 1, quantity: 20 }])).toBeNull();
    expect(findInsufficientStock(balances, [{ item_id: 1, quantity: 60 }])).toEqual({
      item_id: 1,
      current_stock: 20,
      requested: 60,
    });
  });
});
