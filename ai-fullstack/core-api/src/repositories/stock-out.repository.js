const { query } = require('../config/db');

async function createHeader(
  { usageDate, shift, note = null, isDummy = false, createdBy },
  client = null
) {
  const result = await query(
    `
      INSERT INTO stock_out (usage_date, shift, note, is_dummy, created_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING
        id,
        TO_CHAR(usage_date, 'YYYY-MM-DD') AS usage_date,
        shift,
        note,
        is_dummy,
        created_by,
        created_at
    `,
    [usageDate, shift, note, isDummy, createdBy],
    client
  );
  return result.rows[0];
}

async function createItem({ stockOutId, itemId, quantity }, client = null) {
  const result = await query(
    `
      INSERT INTO stock_out_items (stock_out_id, item_id, quantity)
      VALUES ($1, $2, $3)
      RETURNING id, stock_out_id, item_id, quantity
    `,
    [stockOutId, itemId, quantity],
    client
  );
  return result.rows[0];
}

async function findById(id, client = null) {
  const headerResult = await query(
    `
      SELECT
        id,
        TO_CHAR(usage_date, 'YYYY-MM-DD') AS usage_date,
        shift,
        note,
        is_dummy,
        created_by,
        created_at
      FROM stock_out
      WHERE id = $1
      LIMIT 1
    `,
    [id],
    client
  );

  const header = headerResult.rows[0];
  if (!header) {
    return null;
  }

  const itemsResult = await query(
    `
      SELECT
        soi.id,
        soi.item_id,
        i.code AS item_code,
        i.name AS item_name,
        i.unit,
        soi.quantity
      FROM stock_out_items soi
      INNER JOIN items i ON i.id = soi.item_id
      WHERE soi.stock_out_id = $1
      ORDER BY i.sort_order ASC, soi.id ASC
    `,
    [id],
    client
  );

  return {
    ...header,
    items: itemsResult.rows,
  };
}

async function findPaginated({ dateFrom, dateTo, shift, itemId, limit, offset }, client = null) {
  const conditions = [];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`so.usage_date >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`so.usage_date <= $${params.length}`);
  }
  if (shift) {
    params.push(shift);
    conditions.push(`so.shift = $${params.length}`);
  }
  if (itemId) {
    params.push(itemId);
    conditions.push(
      `EXISTS (SELECT 1 FROM stock_out_items soi_f WHERE soi_f.stock_out_id = so.id AND soi_f.item_id = $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(
    `SELECT COUNT(*)::INTEGER AS total FROM stock_out so ${whereClause}`,
    params,
    client
  );

  const dataParams = [...params, limit, offset];
  const rowsResult = await query(
    `
      SELECT
        so.id,
        TO_CHAR(so.usage_date, 'YYYY-MM-DD') AS usage_date,
        so.shift,
        so.note,
        so.is_dummy,
        so.created_by,
        so.created_at,
        COALESCE(SUM(soi.quantity), 0)::INTEGER AS total_quantity
      FROM stock_out so
      LEFT JOIN stock_out_items soi ON soi.stock_out_id = so.id
      ${whereClause}
      GROUP BY so.id
      ORDER BY so.usage_date DESC, so.created_at DESC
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
  createHeader,
  createItem,
  findById,
  findPaginated,
};
