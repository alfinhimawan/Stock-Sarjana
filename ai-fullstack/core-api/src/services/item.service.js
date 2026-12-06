const defaultItemRepository = require('../repositories/item.repository');

function createItemService(deps = {}) {
  const itemRepository = deps.itemRepository || defaultItemRepository;

  async function listItems() {
    return itemRepository.findAllActive();
  }

  return {
    listItems,
  };
}

module.exports = {
  createItemService,
};
