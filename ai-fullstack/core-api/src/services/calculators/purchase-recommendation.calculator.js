/**
 * Pure calculator satu-satunya rumus resmi rekomendasi jumlah pembelian ayam (W11):
 *   recommended_qty = MAX(0, CEIL(SUM(prediksi_harian_dalam_horizon) + safety_stock_total - sisa_stok_total))
 *
 * Ketetapan MVP (disetujui Alfin):
 * - Pembulatan CEIL ke satuan potong utuh, tanpa konversi ekor/pack.
 * - Rekomendasi resmi adalah total agregat (bukan per potongan).
 */

function sumPredictions(predictions = []) {
  const sum = predictions.reduce((acc, point) => {
    const val = Number(point.predicted_usage);
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
  return Number(sum.toFixed(2));
}

function calculatePurchaseRecommendation({
  predictedUsageSum = 0,
  safetyStock = 0,
  currentStock = 0,
}) {
  const predicted = Number(Number(predictedUsageSum).toFixed(2));
  const safety = Number(safetyStock);
  const current = Number(currentStock);

  const rawNeed = predicted + safety - current;
  const recommendedQty = Math.max(0, Math.ceil(rawNeed));

  return {
    predicted_usage_sum: predicted,
    safety_stock: safety,
    current_stock: current,
    recommended_qty: recommendedQty,
  };
}

module.exports = {
  sumPredictions,
  calculatePurchaseRecommendation,
};
