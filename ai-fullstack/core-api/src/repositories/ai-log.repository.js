const { query } = require('../config/db');

async function create(
  {
    feature,
    status,
    latencyMs = null,
    modelName = null,
    modelVersion = null,
    requestMeta = {},
    responsePayload = null,
    errorCode = null,
    errorMessage = null,
    createdBy = null,
  },
  client = null
) {
  const result = await query(
    `
      INSERT INTO ai_request_logs (
        feature,
        status,
        latency_ms,
        model_name,
        model_version,
        request_meta,
        response_payload,
        error_code,
        error_message,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10)
      RETURNING
        id,
        feature,
        status,
        latency_ms,
        model_name,
        model_version,
        request_meta,
        response_payload,
        error_code,
        error_message,
        created_by,
        created_at
    `,
    [
      feature,
      status,
      latencyMs,
      modelName,
      modelVersion,
      JSON.stringify(requestMeta),
      responsePayload !== null ? JSON.stringify(responsePayload) : null,
      errorCode,
      errorMessage,
      createdBy,
    ],
    client
  );
  return result.rows[0];
}

async function findById(id, client = null) {
  const result = await query(
    `
      SELECT
        id,
        feature,
        status,
        latency_ms,
        model_name,
        model_version,
        request_meta,
        response_payload,
        error_code,
        error_message,
        created_by,
        created_at
      FROM ai_request_logs
      WHERE id = $1
      LIMIT 1
    `,
    [id],
    client
  );
  return result.rows[0] || null;
}

module.exports = {
  create,
  findById,
};
