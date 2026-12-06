const path = require('path');
const bcrypt = require('bcryptjs');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const BCRYPT_COST = 10;

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const nextValue = argv[i + 1];
      if (nextValue && !nextValue.startsWith('--')) {
        args[key] = nextValue;
        i += 1;
      }
    }
  }
  return args;
}

function createPgClient(databaseUrl) {
  const useSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');
  return new Client({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });
}

async function createCoordinator({
  username,
  password,
  displayName,
  databaseUrl = process.env.DATABASE_URL,
}) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum diatur. Isi ai-fullstack/core-api/.env terlebih dahulu.');
  }
  if (!username || username.trim().length < 3) {
    throw new Error('Username koordinator wajib diisi (minimal 3 karakter).');
  }
  if (!password || password.length < 8) {
    throw new Error('Password koordinator wajib diisi (minimal 8 karakter).');
  }
  if (!displayName || displayName.trim().length < 2) {
    throw new Error('Display name koordinator wajib diisi.');
  }

  const normalizedUsername = username.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const client = createPgClient(databaseUrl);
  await client.connect();

  try {
    const result = await client.query(
      `
        INSERT INTO users (username, password_hash, display_name)
        VALUES ($1, $2, $3)
        ON CONFLICT (username) DO UPDATE
        SET
          password_hash = EXCLUDED.password_hash,
          display_name = EXCLUDED.display_name
        RETURNING id, username, display_name, created_at
      `,
      [normalizedUsername, passwordHash, displayName.trim()]
    );

    const user = result.rows[0];
    console.log(
      `Akun koordinator berhasil disimpan: id=${user.id}, username=${user.username}, display_name=${user.display_name}`
    );
    return user;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  const cli = parseCliArgs(process.argv.slice(2));
  createCoordinator({
    username: cli.username || process.env.COORDINATOR_USERNAME,
    password: cli.password || process.env.COORDINATOR_PASSWORD,
    displayName:
      cli.name || process.env.COORDINATOR_DISPLAY_NAME || 'Koordinator Ayam Geprek Sarjana',
  })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal membuat akun koordinator:', err.message);
      console.error(
        'Contoh pemakaian: npm run db:create-coordinator -- --username koordinator --password <min-8-karakter> --name "Koordinator AGS"'
      );
      process.exit(1);
    });
}

module.exports = {
  BCRYPT_COST,
  parseCliArgs,
  createCoordinator,
};
