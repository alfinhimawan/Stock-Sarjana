const { query } = require('../config/db');

async function findAllActive(client = null) {
  const result = await query(
    `
      SELECT id, code, name, category, unit, sort_order, is_active
      FROM items
      WHERE is_active = true
      ORDER BY sort_order ASC, id ASC
    `,
    [],
    client
  );
  return result.rows;
}

async function findById(id, client = null) {
  const result = await query(
    `
      SELECT id, code, name, category, unit, sort_order, is_active
      FROM items
      WHERE id = $1
      LIMIT 1
    `,
    [id],
    client
  );
  return result.rows[0] || null;
}

async function findByIds(ids, client = null) {
  const result = await query(
    `
      SELECT id, code, name, category, unit, sort_order, is_active
      FROM items
      WHERE id = ANY($1::smallint[])
      ORDER BY sort_order ASC, id ASC
    `,
    [ids],
    client
  );
  return result.rows;
}

/**
 * Mengunci baris items terkait dalam transaksi aktif (ORDER BY id mencegah deadlock).
 */
async function lockByIdsForUpdate(ids, client) {
  const result = await query(
    `
      SELECT id, code, name, unit
      FROM items
      WHERE id = ANY($1::smallint[])
      ORDER BY id ASC
      FOR UPDATE
    `,
    [ids],
    client
  );
  return result.rows;
}

module.exports = {
  findAllActive,
  findById,
  findByIds,
  lockByIdsForUpdate,
};
