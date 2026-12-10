const {
  calculateOpnameDiff,
  calculateOpnameBatch,
} = require('../../../src/services/calculators/opname-diff.calculator');

describe('Unit — opname-diff.calculator', () => {
  test('skenario Project Plan: sistem 15 vs fisik 13 -> -2 tidak_balance; fisik 15 -> 0 balance', () => {
    expect(calculateOpnameDiff(15, 13)).toEqual({
      system_stock: 15,
      physical_stock: 13,
      difference: -2,
      status: 'tidak_balance',
    });

    expect(calculateOpnameDiff(15, 15)).toEqual({
      system_stock: 15,
      physical_stock: 15,
      difference: 0,
      status: 'balance',
    });

    expect(calculateOpnameDiff(15, 18)).toEqual({
      system_stock: 15,
      physical_stock: 18,
      difference: 3,
      status: 'tidak_balance',
    });
  });

  test('calculateOpnameBatch menghitung banyak potongan berdasarkan snapshot saldo sistem', () => {
    const balances = new Map([
      [1, 15],
      [2, 20],
    ]);

    const rows = calculateOpnameBatch(balances, [
      { item_id: 1, physical_stock: 13 },
      { item_id: 2, physical_stock: 20 },
    ]);

    expect(rows).toEqual([
      { item_id: 1, system_stock: 15, physical_stock: 13, difference: -2, status: 'tidak_balance' },
      { item_id: 2, system_stock: 20, physical_stock: 20, difference: 0, status: 'balance' },
    ]);
  });
});
