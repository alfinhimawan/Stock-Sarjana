process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT || '3000';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://test_user:test_pass@localhost:5432/stoksarjana_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-minimum-16-chars';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
process.env.CORS_ORIGINS = process.env.CORS_ORIGINS || 'http://localhost:5173';
process.env.AI_SERVICE_MODE = process.env.AI_SERVICE_MODE || 'mock';
process.env.LOG_LEVEL = 'silent';
