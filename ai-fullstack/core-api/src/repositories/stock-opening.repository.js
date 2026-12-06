const { query } = require('../config/db');

async function findAll(client = null) {
  const result = await query(
    `
      SELECT
        i.id AS item_id,
        i.code AS item_code,
        i.name AS item_name,
        i.unit,
        i.sort_order,
        COALESCE(so.quantity, 0)::INTEGER AS quantity,
        TO_CHAR(so.effective_date, 'YYYY-MM-DD') AS effective_date,
        so.created_by,
        so.created_at,
        so.updated_at
      FROM items i
      LEFT JOIN stock_opening so ON so.item_id = i.id
      WHERE i.is_active = true
      ORDER BY i.sort_order ASC, i.id ASC
    `,
    [],
    client
  );
  return result.rows;
}

async function upsertOne({ itemId, quantity, effectiveDate, createdBy }, client = null) {
  const result = await query(
    `
      INSERT INTO stock_opening (item_id, quantity, effective_date, created_by)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (item_id) DO UPDATE
      SET
        quantity = EXCLUDED.quantity,
        effective_date = EXCLUDED.effective_date,
        created_by = EXCLUDED.created_by,
        updated_at = now()
      RETURNING
        id,
        item_id,
        quantity,
        TO_CHAR(effective_date, 'YYYY-MM-DD') AS effective_date,
        created_by,
        created_at,
        updated_at
    `,
    [itemId, quantity, effectiveDate, createdBy],
    client
  );
  return result.rows[0];
}

module.exports = {
  findAll,
  upsertOne,
};
