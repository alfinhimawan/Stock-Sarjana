const { query } = require('../config/db');

async function findAll(client = null) {
  const result = await query(
    `
      SELECT
        st.id,
        st.scope,
        st.item_id,
        i.code AS item_code,
        i.name AS item_name,
        st.min_stock,
        st.ds_default_value,
        st.source,
        st.updated_by,
        st.updated_at
      FROM stock_thresholds st
      LEFT JOIN items i ON i.id = st.item_id
      ORDER BY
        CASE WHEN st.scope = 'total' THEN 0 ELSE 1 END ASC,
        i.sort_order ASC NULLS FIRST,
        st.id ASC
    `,
    [],
    client
  );
  return result.rows;
}

async function findTotal(client = null) {
  const result = await query(
    `
      SELECT
        id,
        scope,
        item_id,
        min_stock,
        ds_default_value,
        source,
        updated_by,
        updated_at
      FROM stock_thresholds
      WHERE scope = 'total' AND item_id IS NULL
      LIMIT 1
    `,
    [],
    client
  );
  return result.rows[0] || null;
}

async function findByItemId(itemId, client = null) {
  const result = await query(
    `
      SELECT
        st.id,
        st.scope,
        st.item_id,
        i.code AS item_code,
        i.name AS item_name,
        st.min_stock,
        st.ds_default_value,
        st.source,
        st.updated_by,
        st.updated_at
      FROM stock_thresholds st
      INNER JOIN items i ON i.id = st.item_id
      WHERE st.scope = 'item' AND st.item_id = $1
      LIMIT 1
    `,
    [itemId],
    client
  );
  return result.rows[0] || null;
}

async function updateMinStock({ scope, itemId = null, minStock, updatedBy }, client = null) {
  const result = await query(
    `
      UPDATE stock_thresholds
      SET
        min_stock = $1,
        source = 'manual',
        updated_by = $2,
        updated_at = now()
      WHERE scope = $3
        AND item_id IS NOT DISTINCT FROM $4
      RETURNING
        id,
        scope,
        item_id,
        min_stock,
        ds_default_value,
        source,
        updated_by,
        updated_at
    `,
    [minStock, updatedBy, scope, itemId],
    client
  );
  return result.rows[0] || null;
}

async function resetToDsDefault({ scope, itemId = null, updatedBy }, client = null) {
  const result = await query(
    `
      UPDATE stock_thresholds
      SET
        min_stock = ds_default_value,
        source = 'ds_default',
        updated_by = $1,
        updated_at = now()
      WHERE scope = $2
        AND item_id IS NOT DISTINCT FROM $3
      RETURNING
        id,
        scope,
        item_id,
        min_stock,
        ds_default_value,
        source,
        updated_by,
        updated_at
    `,
    [updatedBy, scope, itemId],
    client
  );
  return result.rows[0] || null;
}

module.exports = {
  findAll,
  findTotal,
  findByItemId,
  updateMinStock,
  resetToDsDefault,
};
