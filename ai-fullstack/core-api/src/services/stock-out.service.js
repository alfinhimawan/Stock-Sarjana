const { withTransaction: defaultWithTransaction } = require('../config/db');
const { ERROR_CODES } = require('../config/constants');
const defaultItemRepository = require('../repositories/item.repository');
const defaultStockOutRepository = require('../repositories/stock-out.repository');
const defaultStockMovementRepository = require('../repositories/stock-movement.repository');
const {
  calculateBalancesFromAggregates,
  findInsufficientStock,
} = require('./calculators/stock-balance.calculator');
const AppError = require('../utils/app-error');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination.util');

function createStockOutService(deps = {}) {
  const withTransaction = deps.withTransaction || defaultWithTransaction;
  const itemRepository = deps.itemRepository || defaultItemRepository;
  const stockOutRepository = deps.stockOutRepository || defaultStockOutRepository;
  const stockMovementRepository = deps.stockMovementRepository || defaultStockMovementRepository;

  async function createStockOut(user, payload) {
    const itemIds = [...payload.items.map((entry) => entry.item_id)].sort((a, b) => a - b);

    return withTransaction(async (client) => {
      // Kunci baris items terkait (SELECT ... FOR UPDATE) untuk mencegah race condition / stok negatif
      const lockedItems = await itemRepository.lockByIdsForUpdate(itemIds, client);
      const lockedItemById = new Map(lockedItems.map((item) => [item.id, item]));
      const invalidItemIds = itemIds.filter((id) => !lockedItemById.has(id));

      if (invalidItemIds.length > 0) {
        throw AppError.badRequest('Terdapat item_id potongan ayam yang tidak ditemukan.', {
          invalid_item_ids: invalidItemIds,
        });
      }

      const aggregates = await stockMovementRepository.getBalanceAggregates(client);
      const { items: balanceItems } = calculateBalancesFromAggregates(aggregates);
      const balanceByItemId = new Map(balanceItems.map((row) => [row.item_id, row.balance]));

      const insufficient = findInsufficientStock(balanceByItemId, payload.items);
      if (insufficient) {
        const targetItem = lockedItemById.get(insufficient.item_id);
        const itemName = targetItem ? targetItem.name : `item #${insufficient.item_id}`;
        throw AppError.badRequest(
          `Stok ${itemName} tidak mencukupi. Sisa stok terkini: ${insufficient.current_stock} potong, diminta: ${insufficient.requested} potong.`,
          insufficient,
          ERROR_CODES.INSUFFICIENT_STOCK
        );
      }

      const header = await stockOutRepository.createHeader(
        {
          usageDate: payload.usage_date,
          shift: payload.shift,
          note: payload.note || null,
          isDummy: Boolean(payload.is_dummy),
          createdBy: user.id,
        },
        client
      );

      for (const entry of payload.items) {
        await stockOutRepository.createItem(
          {
            stockOutId: header.id,
            itemId: entry.item_id,
            quantity: entry.quantity,
          },
          client
        );
      }

      return stockOutRepository.findById(header.id, client);
    });
  }

  async function listStockOut(query = {}) {
    const { page, limit, offset } = parsePagination(query);
    const { rows, total } = await stockOutRepository.findPaginated({
      dateFrom: query.date_from,
      dateTo: query.date_to,
      shift: query.shift,
      itemId: query.item_id,
      limit,
      offset,
    });

    return {
      rows,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async function getStockOutById(id) {
    const record = await stockOutRepository.findById(id);
    if (!record) {
      throw AppError.notFound('Transaksi stok keluar tidak ditemukan.');
    }
    return record;
  }

  return {
    createStockOut,
    listStockOut,
    getStockOutById,
  };
}

module.exports = {
  createStockOutService,
};
