const { query } = require('../config/db');

const GROUP_BY_FORMAT = Object.freeze({
  day: "TO_CHAR(si.entry_date, 'YYYY-MM-DD')",
  week: "TO_CHAR(DATE_TRUNC('week', si.entry_date)::DATE, 'YYYY-MM-DD')",
  month: "TO_CHAR(si.entry_date, 'YYYY-MM')",
});

async function createHeader(
  { entryDate, supplierName = null, source, aiLogId = null, note = null, isDummy = false, createdBy },
  client = null
) {
  const result = await query(
    `
      INSERT INTO stock_in (entry_date, supplier_name, source, ai_log_id, note, is_dummy, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        TO_CHAR(entry_date, 'YYYY-MM-DD') AS entry_date,
        supplier_name,
        source,
        ai_log_id,
        note,
        is_dummy,
        created_by,
        created_at
    `,
    [entryDate, supplierName, source, aiLogId, note, isDummy, createdBy],
    client
  );
  return result.rows[0];
}

async function createItem({ stockInId, itemId, quantity, totalPrice = 0 }, client = null) {
  const result = await query(
    `
      INSERT INTO stock_in_items (stock_in_id, item_id, quantity, total_price)
      VALUES ($1, $2, $3, $4)
      RETURNING id, stock_in_id, item_id, quantity, total_price::DOUBLE PRECISION AS total_price
    `,
    [stockInId, itemId, quantity, totalPrice],
    client
  );
  return result.rows[0];
}

async function findById(id, client = null) {
  const headerResult = await query(
    `
      SELECT
        id,
        TO_CHAR(entry_date, 'YYYY-MM-DD') AS entry_date,
        supplier_name,
        source,
        ai_log_id,
        note,
        is_dummy,
        created_by,
        created_at
      FROM stock_in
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
        sii.id,
        sii.item_id,
        i.code AS item_code,
        i.name AS item_name,
        i.unit,
        sii.quantity,
        sii.total_price::DOUBLE PRECISION AS total_price
      FROM stock_in_items sii
      INNER JOIN items i ON i.id = sii.item_id
      WHERE sii.stock_in_id = $1
      ORDER BY i.sort_order ASC, sii.id ASC
    `,
    [id],
    client
  );

  return {
    ...header,
    items: itemsResult.rows,
  };
}

async function findPaginated({ dateFrom, dateTo, itemId, limit, offset }, client = null) {
  const conditions = [];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`si.entry_date >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`si.entry_date <= $${params.length}`);
  }
  if (itemId) {
    params.push(itemId);
    conditions.push(
      `EXISTS (SELECT 1 FROM stock_in_items sii_f WHERE sii_f.stock_in_id = si.id AND sii_f.item_id = $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(
    `SELECT COUNT(*)::INTEGER AS total FROM stock_in si ${whereClause}`,
    params,
    client
  );

  const dataParams = [...params, limit, offset];
  const rowsResult = await query(
    `
      SELECT
        si.id,
        TO_CHAR(si.entry_date, 'YYYY-MM-DD') AS entry_date,
        si.supplier_name,
        si.source,
        si.ai_log_id,
        si.note,
        si.is_dummy,
        si.created_by,
        si.created_at,
        COALESCE(SUM(sii.quantity), 0)::INTEGER AS total_quantity,
        COALESCE(SUM(sii.total_price), 0)::DOUBLE PRECISION AS total_price
      FROM stock_in si
      LEFT JOIN stock_in_items sii ON sii.stock_in_id = si.id
      ${whereClause}
      GROUP BY si.id
      ORDER BY si.entry_date DESC, si.created_at DESC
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

async function getSummary({ dateFrom, dateTo, groupBy = 'day' }, client = null) {
  const periodExpr = GROUP_BY_FORMAT[groupBy] || GROUP_BY_FORMAT.day;
  const conditions = ['si.is_dummy = false'];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`si.entry_date >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`si.entry_date <= $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const result = await query(
    `
      SELECT
        ${periodExpr} AS period,
        COUNT(DISTINCT si.id)::INTEGER AS transaction_count,
        COALESCE(SUM(sii.quantity), 0)::INTEGER AS total_quantity,
        COALESCE(SUM(sii.total_price), 0)::DOUBLE PRECISION AS total_price
      FROM stock_in si
      INNER JOIN stock_in_items sii ON sii.stock_in_id = si.id
      ${whereClause}
      GROUP BY period
      ORDER BY period ASC
    `,
    params,
    client
  );

  return result.rows;
}

module.exports = {
  createHeader,
  createItem,
  findById,
  findPaginated,
  getSummary,
};
