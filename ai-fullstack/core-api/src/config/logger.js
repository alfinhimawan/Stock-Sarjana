const pino = require('pino');
const { env } = require('./env');

const logger = pino({
  level: env.logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-api-key"]',
      '*.password',
      '*.password_hash',
      '*.token',
      '*.jwtSecret',
      '*.aiServiceApiKey',
      '*.image',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'stoksarjana-core-api',
    env: env.nodeEnv,
  },
});

module.exports = logger;
