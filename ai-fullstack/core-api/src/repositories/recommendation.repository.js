const { query } = require('../config/db');

async function create(
  {
    asOfDate,
    horizonDays,
    source,
    predictedUsageSum,
    safetyStock,
    currentStock,
    recommendedQty,
    fallbackAvg7d = null,
    aiLogId = null,
    createdBy = null,
  },
  client = null
) {
  const result = await query(
    `
      INSERT INTO purchase_recommendations (
        as_of_date,
        horizon_days,
        source,
        predicted_usage_sum,
        safety_stock,
        current_stock,
        recommended_qty,
        fallback_avg_7d,
        ai_log_id,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING
        id,
        TO_CHAR(as_of_date, 'YYYY-MM-DD') AS as_of_date,
        horizon_days,
        source,
        predicted_usage_sum::DOUBLE PRECISION AS predicted_usage_sum,
        safety_stock,
        current_stock,
        recommended_qty,
        fallback_avg_7d::DOUBLE PRECISION AS fallback_avg_7d,
        ai_log_id,
        created_by,
        created_at
    `,
    [
      asOfDate,
      horizonDays,
      source,
      predictedUsageSum,
      safetyStock,
      currentStock,
      recommendedQty,
      fallbackAvg7d,
      aiLogId,
      createdBy,
    ],
    client
  );
  return result.rows[0];
}

async function findPaginated({ limit, offset }, client = null) {
  const countResult = await query(
    'SELECT COUNT(*)::INTEGER AS total FROM purchase_recommendations',
    [],
    client
  );

  const rowsResult = await query(
    `
      SELECT
        id,
        TO_CHAR(as_of_date, 'YYYY-MM-DD') AS as_of_date,
        horizon_days,
        source,
        predicted_usage_sum::DOUBLE PRECISION AS predicted_usage_sum,
        safety_stock,
        current_stock,
        recommended_qty,
        fallback_avg_7d::DOUBLE PRECISION AS fallback_avg_7d,
        ai_log_id,
        created_by,
        created_at
      FROM purchase_recommendations
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `,
    [limit, offset],
    client
  );

  return {
    rows: rowsResult.rows,
    total: countResult.rows[0].total,
  };
}

module.exports = {
  create,
  findPaginated,
};
