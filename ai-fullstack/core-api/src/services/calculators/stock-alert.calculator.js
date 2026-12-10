/**
 * Pure calculator untuk deteksi peringatan stok minimum (W10).
 * ATURAN: Fungsi murni tanpa I/O, tanpa DB, tanpa process.env, tanpa new Date() implisit.
 * Ambang total (default DS 100) dan ambang per 6 potongan (23/22/23/21/13/10) dievaluasi terpisah.
 */

function isBelowMinimum(balance, minStock) {
  return Number(balance) < Number(minStock);
}

function evaluateStockAlerts({
  balanceItems = [],
  totalBalance = 0,
  totalThreshold = null,
  itemThresholds = [],
}) {
  const thresholdByItemId = new Map(
    itemThresholds.map((row) => [Number(row.item_id), row])
  );

  const alerts = [];

  const totalMinStock = totalThreshold ? Number(totalThreshold.min_stock) : 0;
  const totalIsBelow = totalThreshold ? isBelowMinimum(totalBalance, totalMinStock) : false;

  if (totalIsBelow) {
    alerts.push({
      scope: 'total',
      item_id: null,
      name: 'Semua Potongan Ayam (Total)',
      balance: Number(totalBalance),
      min_stock: totalMinStock,
      deficit: totalMinStock - Number(totalBalance),
      message: `Total stok ayam menipis (${Number(totalBalance)} potong, di bawah batas minimum ${totalMinStock} potong).`,
    });
  }

  const items = balanceItems.map((item) => {
    const threshold = thresholdByItemId.get(Number(item.item_id)) || null;
    const minStock = threshold ? Number(threshold.min_stock) : 0;
    const belowMin = threshold ? isBelowMinimum(item.balance, minStock) : false;

    if (belowMin) {
      alerts.push({
        scope: 'item',
        item_id: item.item_id,
        name: item.item_name,
        balance: Number(item.balance),
        min_stock: minStock,
        deficit: minStock - Number(item.balance),
        message: `Stok ${item.item_name} menipis (${Number(item.balance)} potong, di bawah batas minimum ${minStock} potong).`,
      });
    }

    return {
      item_id: item.item_id,
      code: item.item_code,
      name: item.item_name,
      unit: item.unit,
      balance: Number(item.balance),
      min_stock: minStock,
      is_below_min: belowMin,
    };
  });

  return {
    items,
    total: {
      balance: Number(totalBalance),
      min_stock: totalMinStock,
      is_below_min: totalIsBelow,
    },
    alerts,
  };
}

module.exports = {
  isBelowMinimum,
  evaluateStockAlerts,
};
