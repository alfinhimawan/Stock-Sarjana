const {
  isBelowMinimum,
  evaluateStockAlerts,
} = require('../../../src/services/calculators/stock-alert.calculator');

describe('Unit — stock-alert.calculator', () => {
  const dsTotalThreshold = { scope: 'total', item_id: null, min_stock: 100 };
  const dsItemThresholds = [
    { scope: 'item', item_id: 1, min_stock: 23 },
    { scope: 'item', item_id: 2, min_stock: 22 },
    { scope: 'item', item_id: 3, min_stock: 23 },
    { scope: 'item', item_id: 4, min_stock: 21 },
    { scope: 'item', item_id: 5, min_stock: 13 },
    { scope: 'item', item_id: 6, min_stock: 10 },
  ];

  test('isBelowMinimum bersifat strict (<): sama dengan ambang tidak memicu peringatan', () => {
    expect(isBelowMinimum(25, 20)).toBe(false);
    expect(isBelowMinimum(20, 20)).toBe(false);
    expect(isBelowMinimum(19, 20)).toBe(true);
    expect(isBelowMinimum(15, 20)).toBe(true);
  });

  test('mengevaluasi ambang total (100) dan per 6 potongan (23/22/23/21/13/10) secara terpisah', () => {
    // Total = 105 (>= 100, aman), tetapi Dada Tulang = 15 (< 23, alert)
    const balanceItems = [
      { item_id: 1, item_code: 'dada-tulang', item_name: 'Dada Tulang', unit: 'potong', balance: 15 },
      { item_id: 2, item_code: 'paha-atas', item_name: 'Paha Atas', unit: 'potong', balance: 25 },
      { item_id: 3, item_code: 'paha-bawah', item_name: 'Paha Bawah', unit: 'potong', balance: 23 },
      { item_id: 4, item_code: 'sayap', item_name: 'Sayap', unit: 'potong', balance: 21 },
      { item_id: 5, item_code: 'menthok', item_name: 'Menthok', unit: 'potong', balance: 13 },
      { item_id: 6, item_code: 'dada-lembut', item_name: 'Dada Lembut', unit: 'potong', balance: 8 },
    ];

    const result = evaluateStockAlerts({
      balanceItems,
      totalBalance: 105,
      totalThreshold: dsTotalThreshold,
      itemThresholds: dsItemThresholds,
    });

    expect(result.total).toEqual({
      balance: 105,
      min_stock: 100,
      is_below_min: false,
    });
    expect(result.alerts).toHaveLength(2);
    expect(result.alerts.map((a) => `${a.scope}:${a.item_id}`)).toEqual(['item:1', 'item:6']);
  });

  test('memicu peringatan level total saat total < 100', () => {
    const result = evaluateStockAlerts({
      balanceItems: [
        { item_id: 1, item_code: 'dada-tulang', item_name: 'Dada Tulang', unit: 'potong', balance: 90 },
      ],
      totalBalance: 90,
      totalThreshold: dsTotalThreshold,
      itemThresholds: dsItemThresholds,
    });

    expect(result.total.is_below_min).toBe(true);
    expect(result.alerts).toHaveLength(1);
    expect(result.alerts[0].scope).toBe('total');
    expect(result.alerts[0].deficit).toBe(10);
  });
});
