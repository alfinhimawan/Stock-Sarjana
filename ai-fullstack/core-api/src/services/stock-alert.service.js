const { createThresholdService } = require('./threshold.service');
const { evaluateStockAlerts } = require('./calculators/stock-alert.calculator');

function createStockAlertService(deps = {}) {
  const thresholdService = deps.thresholdService || createThresholdService(deps);

  async function evaluateBalancesWithThresholds({ items, total }, client = null) {
    const thresholds = await thresholdService.getThresholds(client);

    return evaluateStockAlerts({
      balanceItems: items,
      totalBalance: total,
      totalThreshold: thresholds.total,
      itemThresholds: thresholds.items,
    });
  }

  return {
    evaluateBalancesWithThresholds,
  };
}

module.exports = {
  createStockAlertService,
};
