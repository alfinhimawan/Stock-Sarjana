const crypto = require('crypto');
const { withTransaction: defaultWithTransaction } = require('../config/db');
const defaultItemRepository = require('../repositories/item.repository');
const defaultStockMovementRepository = require('../repositories/stock-movement.repository');
const defaultOpnameRepository = require('../repositories/opname.repository');
const { calculateBalancesFromAggregates } = require('./calculators/stock-balance.calculator');
const { calculateOpnameBatch } = require('./calculators/opname-diff.calculator');
const AppError = require('../utils/app-error');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination.util');

function createOpnameService(deps = {}) {
  const withTransaction = deps.withTransaction || defaultWithTransaction;
  const itemRepository = deps.itemRepository || defaultItemRepository;
  const stockMovementRepository = deps.stockMovementRepository || defaultStockMovementRepository;
  const opnameRepository = deps.opnameRepository || defaultOpnameRepository;

  async function createOpname(user, payload) {
    const itemIds = payload.items.map((entry) => entry.item_id);

    return withTransaction(async (client) => {
      const existingItems = await itemRepository.findByIds(itemIds, client);
      const validIds = new Set(existingItems.map((item) => item.id));
      const invalidItemIds = itemIds.filter((id) => !validIds.has(id));

      if (invalidItemIds.length > 0) {
        throw AppError.badRequest('Terdapat item_id potongan ayam yang tidak ditemukan.', {
          invalid_item_ids: invalidItemIds,
        });
      }

      // Ambil snapshot system_stock terkini; opname TIDAK mengubah saldo stok sistem
      const aggregates = await stockMovementRepository.getBalanceAggregates(client);
      const { items: balanceItems } = calculateBalancesFromAggregates(aggregates);
      const balanceByItemId = new Map(balanceItems.map((row) => [row.item_id, row.balance]));

      const calculatedRows = calculateOpnameBatch(balanceByItemId, payload.items);
      const batchId = crypto.randomUUID();
      const note = payload.note || null;

      for (const row of calculatedRows) {
        await opnameRepository.createOne(
          {
            batchId,
            itemId: row.item_id,
            opnameDate: payload.opname_date,
            systemStock: row.system_stock,
            physicalStock: row.physical_stock,
            difference: row.difference,
            status: row.status,
            note,
            createdBy: user.id,
          },
          client
        );
      }

      const savedRows = await opnameRepository.findByBatchId(batchId, client);

      return {
        batch_id: batchId,
        opname_date: payload.opname_date,
        note,
        items: savedRows,
      };
    });
  }

  async function listOpname(query = {}) {
    const { page, limit, offset } = parsePagination(query);
    const { rows, total } = await opnameRepository.findBatchesPaginated({
      dateFrom: query.date_from,
      dateTo: query.date_to,
      limit,
      offset,
    });

    return {
      rows,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async function getOpnameByBatchId(batchId) {
    const rows = await opnameRepository.findByBatchId(batchId);
    if (!rows || rows.length === 0) {
      throw AppError.notFound('Data stock opname tidak ditemukan.');
    }

    return {
      batch_id: batchId,
      opname_date: rows[0].opname_date,
      note: rows[0].note,
      created_by: rows[0].created_by,
      created_at: rows[0].created_at,
      items: rows,
    };
  }

  return {
    createOpname,
    listOpname,
    getOpnameByBatchId,
  };
}

module.exports = {
  createOpnameService,
};
