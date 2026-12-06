const { withTransaction: defaultWithTransaction } = require('../config/db');
const defaultItemRepository = require('../repositories/item.repository');
const defaultStockInRepository = require('../repositories/stock-in.repository');
const defaultAiLogRepository = require('../repositories/ai-log.repository');
const AppError = require('../utils/app-error');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination.util');

function createStockInService(deps = {}) {
  const withTransaction = deps.withTransaction || defaultWithTransaction;
  const itemRepository = deps.itemRepository || defaultItemRepository;
  const stockInRepository = deps.stockInRepository || defaultStockInRepository;
  const aiLogRepository = deps.aiLogRepository || defaultAiLogRepository;

  async function createStockIn(user, payload) {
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

      if (payload.ai_log_id) {
        const aiLog = await aiLogRepository.findById(payload.ai_log_id, client);
        if (!aiLog) {
          throw AppError.badRequest('Referensi ai_log_id tidak ditemukan.', {
            field: 'ai_log_id',
          });
        }
      }

      const header = await stockInRepository.createHeader(
        {
          entryDate: payload.entry_date,
          supplierName: payload.supplier_name || null,
          source: payload.source,
          aiLogId: payload.ai_log_id || null,
          note: payload.note || null,
          isDummy: Boolean(payload.is_dummy),
          createdBy: user.id,
        },
        client
      );

      for (const entry of payload.items) {
        await stockInRepository.createItem(
          {
            stockInId: header.id,
            itemId: entry.item_id,
            quantity: entry.quantity,
            totalPrice: entry.total_price ?? 0,
          },
          client
        );
      }

      return stockInRepository.findById(header.id, client);
    });
  }

  async function listStockIn(query = {}) {
    const { page, limit, offset } = parsePagination(query);
    const { rows, total } = await stockInRepository.findPaginated({
      dateFrom: query.date_from,
      dateTo: query.date_to,
      itemId: query.item_id,
      limit,
      offset,
    });

    return {
      rows,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async function getStockInById(id) {
    const record = await stockInRepository.findById(id);
    if (!record) {
      throw AppError.notFound('Transaksi stok masuk tidak ditemukan.');
    }
    return record;
  }

  async function getStockInSummary(query = {}) {
    const groupBy = query.group_by || 'day';
    const periods = await stockInRepository.getSummary({
      dateFrom: query.date_from,
      dateTo: query.date_to,
      groupBy,
    });

    const totals = periods.reduce(
      (acc, row) => ({
        transaction_count: acc.transaction_count + (Number(row.transaction_count) || 0),
        total_quantity: acc.total_quantity + (Number(row.total_quantity) || 0),
        total_price: acc.total_price + (Number(row.total_price) || 0),
      }),
      { transaction_count: 0, total_quantity: 0, total_price: 0 }
    );

    return {
      group_by: groupBy,
      periods,
      totals,
    };
  }

  return {
    createStockIn,
    listStockIn,
    getStockInById,
    getStockInSummary,
  };
}

module.exports = {
  createStockInService,
};
