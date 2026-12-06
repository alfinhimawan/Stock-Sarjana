require('dotenv').config();

module.exports = {
  databaseUrl: process.env.DATABASE_URL,
  dir: 'db/migrations',
  migrationsTable: 'pgmigrations',
  direction: 'up',
  checkOrder: true,
  ignorePattern: '^\\.',
  ssl:
    process.env.DATABASE_URL && process.env.DATABASE_URL.includes('sslmode=require')
      ? { rejectUnauthorized: false }
      : undefined,
};
