const { OPNAME_STATUSES } = require('../../config/constants');

/**
 * Pure calculator untuk perhitungan selisih stock opname (W10).
 * ATURAN: difference = physical_stock - system_stock; 0 -> balance, selain itu -> tidak_balance.
 * Opname TIDAK mengubah stok sistem.
 */

function calculateOpnameDiff(systemStock, physicalStock) {
  const sys = Number(systemStock);
  const phys = Number(physicalStock);
  const difference = phys - sys;
  const status = difference === 0 ? OPNAME_STATUSES.BALANCE : OPNAME_STATUSES.TIDAK_BALANCE;

  return {
    system_stock: sys,
    physical_stock: phys,
    difference,
    status,
  };
}

function calculateOpnameBatch(balanceByItemId, requestedItems = []) {
  return requestedItems.map((entry) => {
    const systemStock = Number(balanceByItemId.get(entry.item_id) ?? 0);
    const diffResult = calculateOpnameDiff(systemStock, entry.physical_stock);

    return {
      item_id: entry.item_id,
      ...diffResult,
    };
  });
}

module.exports = {
  calculateOpnameDiff,
  calculateOpnameBatch,
};
