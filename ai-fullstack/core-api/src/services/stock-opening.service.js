const { withTransaction: defaultWithTransaction } = require('../config/db');
const defaultItemRepository = require('../repositories/item.repository');
const defaultStockOpeningRepository = require('../repositories/stock-opening.repository');
const AppError = require('../utils/app-error');

function createStockOpeningService(deps = {}) {
  const withTransaction = deps.withTransaction || defaultWithTransaction;
  const itemRepository = deps.itemRepository || defaultItemRepository;
  const stockOpeningRepository = deps.stockOpeningRepository || defaultStockOpeningRepository;

  async function getOpening() {
    return stockOpeningRepository.findAll();
  }

  async function upsertOpening(user, { effective_date: effectiveDate, items }) {
    const itemIds = items.map((entry) => entry.item_id);

    return withTransaction(async (client) => {
      const existingItems = await itemRepository.findByIds(itemIds, client);
      const validIds = new Set(existingItems.map((item) => item.id));
      const invalidItemIds = itemIds.filter((id) => !validIds.has(id));

      if (invalidItemIds.length > 0) {
        throw AppError.badRequest('Terdapat item_id potongan ayam yang tidak ditemukan.', {
          invalid_item_ids: invalidItemIds,
        });
      }

      for (const entry of items) {
        await stockOpeningRepository.upsertOne(
          {
            itemId: entry.item_id,
            quantity: entry.quantity,
            effectiveDate,
            createdBy: user.id,
          },
          client
        );
      }

      return stockOpeningRepository.findAll(client);
    });
  }

  return {
    getOpening,
    upsertOpening,
  };
}

module.exports = {
  createStockOpeningService,
};
