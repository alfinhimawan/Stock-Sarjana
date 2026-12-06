/**
 * Pure calculator untuk perhitungan sisa stok ayam (W9 / W10).
 * ATURAN: Fungsi murni tanpa I/O, tanpa DB, tanpa process.env, tanpa new Date() implisit.
 */

function calculateItemBalance({ opening_qty = 0, total_in_qty = 0, total_out_qty = 0 }) {
  const opening = Number(opening_qty) || 0;
  const totalIn = Number(total_in_qty) || 0;
  const totalOut = Number(total_out_qty) || 0;
  return opening + totalIn - totalOut;
}

/**
 * Menghitung sisa stok per potongan dan total dari agregat repository.
 */
function calculateBalancesFromAggregates(aggregates = []) {
  const items = aggregates.map((row) => {
    const openingQty = Number(row.opening_qty) || 0;
    const totalInQty = Number(row.total_in_qty) || 0;
    const totalOutQty = Number(row.total_out_qty) || 0;
    const balance = calculateItemBalance({
      opening_qty: openingQty,
      total_in_qty: totalInQty,
      total_out_qty: totalOutQty,
    });

    return {
      item_id: row.item_id,
      item_code: row.item_code,
      item_name: row.item_name,
      unit: row.unit,
      effective_date: row.effective_date || null,
      opening_qty: openingQty,
      total_in_qty: totalInQty,
      total_out_qty: totalOutQty,
      balance,
    };
  });

  const total = items.reduce((sum, item) => sum + item.balance, 0);

  return {
    items,
    total,
  };
}

/**
 * Menghitung sisa stok langsung dari daftar transaksi mentah (memfilter tanggal >= effective_date).
 * Potongan tanpa stok awal dianggap opening = 0 dan seluruh transaksi dihitung.
 */
function calculateItemBalanceFromTransactions({ opening = null, stockIns = [], stockOuts = [] }) {
  const openingQty = opening ? Number(opening.quantity) || 0 : 0;
  const effectiveDate = opening && opening.effective_date ? opening.effective_date : null;

  const totalIn = stockIns
    .filter((tx) => !effectiveDate || tx.entry_date >= effectiveDate)
    .reduce((sum, tx) => sum + (Number(tx.quantity) || 0), 0);

  const totalOut = stockOuts
    .filter((tx) => !effectiveDate || tx.usage_date >= effectiveDate)
    .reduce((sum, tx) => sum + (Number(tx.quantity) || 0), 0);

  return openingQty + totalIn - totalOut;
}

/**
 * Memeriksa apakah setiap permintaan stok keluar mencukupi sisa stok terkini.
 * Mengembalikan detail kekurangan pertama atau null jika semua mencukupi.
 */
function findInsufficientStock(balanceByItemId, requestedItems = []) {
  for (const reqItem of requestedItems) {
    const currentStock = Number(balanceByItemId.get(reqItem.item_id) ?? 0);
    const requested = Number(reqItem.quantity);

    if (requested > currentStock) {
      return {
        item_id: reqItem.item_id,
        current_stock: currentStock,
        requested,
      };
    }
  }
  return null;
}

module.exports = {
  calculateItemBalance,
  calculateBalancesFromAggregates,
  calculateItemBalanceFromTransactions,
  findInsufficientStock,
};
