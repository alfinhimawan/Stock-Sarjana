const { query } = require('../config/db');

async function findByUsername(username, client = null) {
  const result = await query(
    `
      SELECT id, username, password_hash, display_name, created_at
      FROM users
      WHERE username = $1
      LIMIT 1
    `,
    [username],
    client
  );
  return result.rows[0] || null;
}

async function findById(id, client = null) {
  const result = await query(
    `
      SELECT id, username, display_name, created_at
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
    [id],
    client
  );
  return result.rows[0] || null;
}

module.exports = {
  findByUsername,
  findById,
};
