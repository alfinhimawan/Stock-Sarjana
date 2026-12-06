const dotenv = require('dotenv');
const Joi = require('joi');

dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  DATABASE_URL_TEST: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .allow('')
    .optional(),
  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().trim().min(1).default('8h'),
  CORS_ORIGINS: Joi.string().allow('').default('http://localhost:5173'),
  AI_SERVICE_MODE: Joi.string().valid('mock', 'live').default('mock'),
  AI_SERVICE_URL: Joi.when('AI_SERVICE_MODE', {
    is: 'live',
    then: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .required(),
    otherwise: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .allow('')
      .default(''),
  }),
  AI_SERVICE_API_KEY: Joi.when('AI_SERVICE_MODE', {
    is: 'live',
    then: Joi.string().trim().min(1).required(),
    otherwise: Joi.string().allow('').default(''),
  }),
  AI_PREDICT_TIMEOUT_MS: Joi.number().integer().min(500).default(8000),
  AI_SCAN_TIMEOUT_MS: Joi.number().integer().min(1000).default(20000),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .optional(),
}).unknown(true);

function parseEnv(rawEnv = process.env) {
  const { value, error } = envSchema.validate(rawEnv, {
    abortEarly: false,
    convert: true,
  });

  if (error) {
    const details = error.details.map((d) => d.message).join('; ');
    throw new Error(`Konfigurasi environment tidak valid: ${details}`);
  }

  const corsOrigins = value.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv: value.NODE_ENV,
    isProduction: value.NODE_ENV === 'production',
    isDevelopment: value.NODE_ENV === 'development',
    isTest: value.NODE_ENV === 'test',
    port: value.PORT,
    databaseUrl: value.DATABASE_URL,
    databaseUrlTest: value.DATABASE_URL_TEST || '',
    jwtSecret: value.JWT_SECRET,
    jwtExpiresIn: value.JWT_EXPIRES_IN,
    corsOrigins,
    aiServiceMode: value.AI_SERVICE_MODE,
    aiServiceUrl: value.AI_SERVICE_URL,
    aiServiceApiKey: value.AI_SERVICE_API_KEY,
    aiPredictTimeoutMs: value.AI_PREDICT_TIMEOUT_MS,
    aiScanTimeoutMs: value.AI_SCAN_TIMEOUT_MS,
    logLevel: value.LOG_LEVEL || (value.NODE_ENV === 'test' ? 'silent' : 'info'),
  });
}

const env = parseEnv(process.env);

module.exports = {
  env,
  parseEnv,
  envSchema,
};
