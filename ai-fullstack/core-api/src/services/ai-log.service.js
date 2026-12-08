const defaultAiLogRepository = require('../repositories/ai-log.repository');

function createAiLogService(deps = {}) {
  const aiLogRepository = deps.aiLogRepository || defaultAiLogRepository;

  async function recordLog(payload, client = null) {
    return aiLogRepository.create(payload, client);
  }

  async function getLogById(id, client = null) {
    return aiLogRepository.findById(id, client);
  }

  return {
    recordLog,
    getLogById,
  };
}

module.exports = {
  createAiLogService,
};
