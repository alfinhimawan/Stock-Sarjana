const { query } = require('../config/db');

async function createOne(
  {
    batchId,
    itemId,
    opnameDate,
    systemStock,
    physicalStock,
    difference,
    status,
    note = null,
    createdBy,
  },
  client = null
) {
  const result = await query(
    `
      INSERT INTO stock_opname (
        batch_id,
        item_id,
        opname_date,
        system_stock,
        physical_stock,
        difference,
        status,
        note,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING
        id,
        batch_id,
        item_id,
        TO_CHAR(opname_date, 'YYYY-MM-DD') AS opname_date,
        system_stock,
        physical_stock,
        difference,
        status,
        note,
        created_by,
        created_at
    `,
    [
      batchId,
      itemId,
      opnameDate,
      systemStock,
      physicalStock,
      difference,
      status,
      note,
      createdBy,
    ],
    client
  );
  return result.rows[0];
}

async function findByBatchId(batchId, client = null) {
  const result = await query(
    `
      SELECT
        so.id,
        so.batch_id,
        so.item_id,
        i.code AS item_code,
        i.name AS item_name,
        i.unit,
        TO_CHAR(so.opname_date, 'YYYY-MM-DD') AS opname_date,
        so.system_stock,
        so.physical_stock,
        so.difference,
        so.status,
        so.note,
        so.created_by,
        so.created_at
      FROM stock_opname so
      INNER JOIN items i ON i.id = so.item_id
      WHERE so.batch_id = $1
      ORDER BY i.sort_order ASC, so.id ASC
    `,
    [batchId],
    client
  );
  return result.rows;
}

async function findBatchesPaginated({ dateFrom, dateTo, limit, offset }, client = null) {
  const conditions = [];
  const params = [];

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`opname_date >= $${params.length}`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`opname_date <= $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(
    `SELECT COUNT(DISTINCT batch_id)::INTEGER AS total FROM stock_opname ${whereClause}`,
    params,
    client
  );

  const dataParams = [...params, limit, offset];
  const rowsResult = await query(
    `
      SELECT
        batch_id,
        TO_CHAR(MIN(opname_date), 'YYYY-MM-DD') AS opname_date,
        COUNT(*)::INTEGER AS item_count,
        COUNT(*) FILTER (WHERE status = 'tidak_balance')::INTEGER AS unbalanced_count,
        MAX(note) AS note,
        MIN(created_by::TEXT)::UUID AS created_by,
        MIN(created_at) AS created_at
      FROM stock_opname
      ${whereClause}
      GROUP BY batch_id
      ORDER BY MIN(opname_date) DESC, MIN(created_at) DESC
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
  createOne,
  findByBatchId,
  findBatchesPaginated,
};
