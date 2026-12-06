const { query } = require('../config/db');

/**
 * Mengambil agregat stok awal, total masuk, dan total keluar per potongan ayam.
 * Perhitungan sisa stok dilakukan oleh calculator/service (bukan di repository).
 */
async function getBalanceAggregates(client = null) {
  const result = await query(
    `
      SELECT
        i.id AS item_id,
        i.code AS item_code,
        i.name AS item_name,
        i.unit,
        i.sort_order,
        COALESCE(so.quantity, 0)::INTEGER AS opening_qty,
        TO_CHAR(so.effective_date, 'YYYY-MM-DD') AS effective_date,
        COALESCE((
          SELECT SUM(sii.quantity)
          FROM stock_in_items sii
          INNER JOIN stock_in si ON si.id = sii.stock_in_id
          WHERE sii.item_id = i.id
            AND (so.effective_date IS NULL OR si.entry_date >= so.effective_date)
        ), 0)::INTEGER AS total_in_qty,
        COALESCE((
          SELECT SUM(soi.quantity)
          FROM stock_out_items soi
          INNER JOIN stock_out sout ON sout.id = soi.stock_out_id
          WHERE soi.item_id = i.id
            AND (so.effective_date IS NULL OR sout.usage_date >= so.effective_date)
        ), 0)::INTEGER AS total_out_qty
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

/**
 * Riwayat gabungan stok masuk dan stok keluar urut waktu input (created_at DESC).
 */
async function findMovementsPaginated({ dateFrom, dateTo, itemId, type, limit, offset }, client = null) {
  const conditions = [];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`m.movement_date >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`m.movement_date <= $${params.length}`);
  }
  if (itemId) {
    params.push(itemId);
    conditions.push(`m.item_id = $${params.length}`);
  }
  if (type) {
    params.push(type);
    conditions.push(`m.movement_type = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const baseCte = `
    WITH movements AS (
      SELECT
        si.id AS transaction_id,
        'in'::VARCHAR(3) AS movement_type,
        si.entry_date AS movement_date,
        sii.item_id,
        i.name AS item_name,
        sii.quantity,
        sii.total_price::DOUBLE PRECISION AS total_price,
        NULL::SMALLINT AS shift,
        si.source,
        si.supplier_name,
        si.note,
        si.created_at
      FROM stock_in si
      INNER JOIN stock_in_items sii ON sii.stock_in_id = si.id
      INNER JOIN items i ON i.id = sii.item_id

      UNION ALL

      SELECT
        so.id AS transaction_id,
        'out'::VARCHAR(3) AS movement_type,
        so.usage_date AS movement_date,
        soi.item_id,
        i.name AS item_name,
        soi.quantity,
        NULL::DOUBLE PRECISION AS total_price,
        so.shift,
        NULL::VARCHAR(12) AS source,
        NULL::VARCHAR(100) AS supplier_name,
        so.note,
        so.created_at
      FROM stock_out so
      INNER JOIN stock_out_items soi ON soi.stock_out_id = so.id
      INNER JOIN items i ON i.id = soi.item_id
    )
  `;

  const countResult = await query(
    `${baseCte} SELECT COUNT(*)::INTEGER AS total FROM movements m ${whereClause}`,
    params,
    client
  );

  const dataParams = [...params, limit, offset];
  const rowsResult = await query(
    `
      ${baseCte}
      SELECT
        m.transaction_id,
        m.movement_type,
        TO_CHAR(m.movement_date, 'YYYY-MM-DD') AS movement_date,
        m.item_id,
        m.item_name,
        m.quantity,
        m.total_price,
        m.shift,
        m.source,
        m.supplier_name,
        m.note,
        m.created_at
      FROM movements m
      ${whereClause}
      ORDER BY m.created_at DESC, m.item_id ASC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
    client
  );

  return {
    rows: rowsResult.rows,
    total: countResult.rows[0].total,
  };
}

module.exports = {
  getBalanceAggregates,
  findMovementsPaginated,
};
