const { matchReceiptItems } = require('../../../src/services/calculators/receipt-item-matcher');

describe('Unit — receipt-item-matcher', () => {
  const masterItems = [
    { id: 1, code: 'dada-tulang', name: 'Dada Tulang' },
    { id: 2, code: 'paha-atas', name: 'Paha Atas' },
    { id: 3, code: 'paha-bawah', name: 'Paha Bawah' },
    { id: 4, code: 'sayap', name: 'Sayap' },
    { id: 5, code: 'menthok', name: 'Menthok' },
    { id: 6, code: 'dada-lembut', name: 'Dada Lembut' },
  ];

  test('mencocokkan alias 6 potongan ayam, membuang item non-ayam ke ignored_items, dan membulatkan quantity desimal', () => {
    const result = matchReceiptItems(
      [
        { name: 'Paha Atas', quantity: 60, unit_price: 15000, total_price: 900000, is_chicken: true },
        { name: 'Mentok Segar', quantity: 10.5, unit_price: 12000, total_price: 126000, is_chicken: true },
        { name: 'Dada Fillet', quantity: 20, unit_price: 16000, total_price: 320000, is_chicken: true },
        { name: 'Tahu Putih', quantity: 80, unit_price: 1000, total_price: 80000, is_chicken: false },
        { name: 'Ceker Ayam', quantity: 30, unit_price: 2000, total_price: 60000, is_chicken: true },
      ],
      masterItems
    );

    expect(result.items).toEqual([
      { item_id: 2, item_code: 'paha-atas', item_name: 'Paha Atas', raw_name: 'Paha Atas', quantity: 60, total_price: 900000 },
      { item_id: 5, item_code: 'menthok', item_name: 'Menthok', raw_name: 'Mentok Segar', quantity: 11, total_price: 126000 },
      { item_id: 6, item_code: 'dada-lembut', item_name: 'Dada Lembut', raw_name: 'Dada Fillet', quantity: 20, total_price: 320000 },
    ]);

    expect(result.ignored_items).toEqual([
      { name: 'Tahu Putih', quantity: 80, total_price: 80000, reason: 'bukan_ayam' },
      { name: 'Ceker Ayam', quantity: 30, total_price: 60000, reason: 'potongan_tidak_dikenali' },
    ]);

    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });

  test('menggabungkan baris duplikat untuk potongan yang sama pada satu nota', () => {
    const result = matchReceiptItems(
      [
        { name: 'Sayap', quantity: 20, unit_price: 10000, total_price: 200000, is_chicken: true },
        { name: 'Sayap Ayam', quantity: 15, unit_price: 10000, total_price: 150000, is_chicken: true },
      ],
      masterItems
    );

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      item_id: 4,
      quantity: 35,
      total_price: 350000,
    });
    expect(result.warnings).toHaveLength(1);
  });
});
