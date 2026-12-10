const {
  sumPredictions,
  calculatePurchaseRecommendation,
} = require('../../../src/services/calculators/purchase-recommendation.calculator');

describe('Unit — purchase-recommendation.calculator (Rumus Resmi W11)', () => {
  test('kasus angka tangan Project Plan: prediksi 240 + SS 100 - sisa 150 = 190', () => {
    const result = calculatePurchaseRecommendation({
      predictedUsageSum: 240,
      safetyStock: 100,
      currentStock: 150,
    });

    expect(result).toEqual({
      predicted_usage_sum: 240,
      safety_stock: 100,
      current_stock: 150,
      recommended_qty: 190,
    });
  });

  test('pembulatan CEIL ke satuan potong utuh dan batas bawah minimum 0', () => {
    expect(
      calculatePurchaseRecommendation({
        predictedUsageSum: 240.1,
        safetyStock: 100,
        currentStock: 150,
      }).recommended_qty
    ).toBe(191);

    // Sisa stok melebihi prediksi + safety stock -> 0 (tidak negatif)
    expect(
      calculatePurchaseRecommendation({
        predictedUsageSum: 200,
        safetyStock: 100,
        currentStock: 350,
      }).recommended_qty
    ).toBe(0);
  });

  test('sumPredictions menjumlahkan prediksi harian non-negatif', () => {
    expect(
      sumPredictions([
        { date: '2026-12-09', predicted_usage: 240.4 },
        { date: '2026-12-10', predicted_usage: 245.5 },
        { date: '2026-12-13', predicted_usage: 0 },
      ])
    ).toBe(485.9);
  });
});
