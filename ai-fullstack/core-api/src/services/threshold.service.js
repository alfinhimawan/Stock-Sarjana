const { THRESHOLD_SCOPES } = require('../config/constants');
const defaultThresholdRepository = require('../repositories/threshold.repository');
const AppError = require('../utils/app-error');

function parseThresholdKey(key) {
  if (key === THRESHOLD_SCOPES.TOTAL) {
    return { scope: THRESHOLD_SCOPES.TOTAL, itemId: null };
  }
  return {
    scope: THRESHOLD_SCOPES.ITEM,
    itemId: Number.parseInt(key, 10),
  };
}

function createThresholdService(deps = {}) {
  const thresholdRepository = deps.thresholdRepository || defaultThresholdRepository;

  async function getThresholds(client = null) {
    const rows = await thresholdRepository.findAll(client);
    const total = rows.find((row) => row.scope === THRESHOLD_SCOPES.TOTAL) || null;
    const items = rows.filter((row) => row.scope === THRESHOLD_SCOPES.ITEM);

    return {
      total,
      items,
    };
  }

  async function updateThreshold(user, key, { min_stock: minStock }) {
    const { scope, itemId } = parseThresholdKey(key);
    const updated = await thresholdRepository.updateMinStock({
      scope,
      itemId,
      minStock,
      updatedBy: user.id,
    });

    if (!updated) {
      throw AppError.notFound('Ambang batas stok tidak ditemukan.');
    }

    return updated;
  }

  async function resetThreshold(user, key) {
    const { scope, itemId } = parseThresholdKey(key);
    const reset = await thresholdRepository.resetToDsDefault({
      scope,
      itemId,
      updatedBy: user.id,
    });

    if (!reset) {
      throw AppError.notFound('Ambang batas stok tidak ditemukan.');
    }

    return reset;
  }

  return {
    getThresholds,
    updateThreshold,
    resetThreshold,
  };
}

module.exports = {
  parseThresholdKey,
  createThresholdService,
};
