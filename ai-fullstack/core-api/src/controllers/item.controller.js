const { ok } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createItemService } = require('../services/item.service');

function createItemController(itemDeps = {}) {
  const itemService = createItemService(itemDeps);

  const list = asyncHandler(async (_req, res) => {
    const items = await itemService.listItems();
    return ok(res, items);
  });

  return { list };
}

module.exports = {
  createItemController,
};
