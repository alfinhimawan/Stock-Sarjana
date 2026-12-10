const defaultStockMovementRepository = require('../repositories/stock-movement.repository');
const { createStockAlertService } = require('./stock-alert.service');
const { calculateBalancesFromAggregates } = require('./calculators/stock-balance.calculator');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination.util');

function createStockBalanceService(deps = {}) {
  const stockMovementRepository = deps.stockMovementRepository || defaultStockMovementRepository;
  const stockAlertService = deps.stockAlertService || createStockAlertService(deps);

  async function getBalances(client = null) {
    const aggregates = await stockMovementRepository.getBalanceAggregates(client);
    return calculateBalancesFromAggregates(aggregates);
  }

  async function getBalanceWithAlerts(client = null) {
    const { items, total } = await getBalances(client);
    return stockAlertService.evaluateBalancesWithThresholds({ items, total }, client);
  }

  async function listMovements(query = {}) {
    const { page, limit, offset } = parsePagination(query);
    const { rows, total } = await stockMovementRepository.findMovementsPaginated({
      dateFrom: query.date_from,
      dateTo: query.date_to,
      itemId: query.item_id,
      type: query.type,
      limit,
      offset,
    });

    return {
      rows,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  return {
    getBalances,
    getBalanceWithAlerts,
    listMovements,
  };
}

module.exports = {
  createStockBalanceService,
};
