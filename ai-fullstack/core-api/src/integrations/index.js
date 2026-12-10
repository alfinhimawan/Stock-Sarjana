const { env } = require('../config/env');
const { createLiveAiClient } = require('./ai-service.client');
const { createMockAiClient } = require('./ai-service.mock.client');

function createAiServiceClient(options = {}) {
  const mode = options.mode || env.aiServiceMode;
  if (mode === 'live') {
    return createLiveAiClient(options);
  }
  return createMockAiClient(options);
}

module.exports = {
  createAiServiceClient,
};
