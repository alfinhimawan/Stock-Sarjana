/**
 * Pure calculator untuk mencocokkan item hasil OCR/Vision AI ke 6 potongan ayam resmi.
 * ATURAN:
 * - Item non-ayam (is_chicken === false) dan item tak dikenali masuk ignored_items[].
 * - Quantity float dari FastAPI dibulatkan ke integer (CEIL) dengan warning agar diperiksa koordinator.
 * - Baris duplikat untuk potongan yang sama digabung agar draf siap dikirim ke POST /stock-in.
 */

const CUT_ALIASES = Object.freeze({
  'dada-tulang': ['dada tulang', 'dada-tulang', 'dada bertulang', 'dada ayam', 'dada'],
  'paha-atas': ['paha atas', 'paha-atas', 'paha atas ayam', 'pa'],
  'paha-bawah': ['paha bawah', 'paha-bawah', 'paha bawah ayam', 'drumstick', 'pentung', 'pb'],
  sayap: ['sayap', 'sayap ayam', 'wing', 'wings'],
  menthok: ['menthok', 'mentok', 'dada menthok', 'dada mentok'],
  'dada-lembut': [
    'dada lembut',
    'dada-lembut',
    'dada fillet',
    'fillet dada',
    'dada tanpa tulang',
    'dada boneless',
    'fillet',
  ],
});

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildLookup(masterItems = []) {
  const byCode = new Map(masterItems.map((item) => [item.code, item]));
  const exactMap = new Map();

  for (const item of masterItems) {
    exactMap.set(normalizeText(item.name), item);
    exactMap.set(normalizeText(item.code), item);
  }

  for (const [code, aliases] of Object.entries(CUT_ALIASES)) {
    const master = byCode.get(code);
    if (!master) continue;
    for (const alias of aliases) {
      exactMap.set(normalizeText(alias), master);
    }
  }

  return { exactMap, masterItems };
}

function findMatchedItem(rawName, lookup) {
  const normalized = normalizeText(rawName);
  if (!normalized) return null;

  if (lookup.exactMap.has(normalized)) {
    return lookup.exactMap.get(normalized);
  }

  // Pencocokan substring untuk variasi label nota (mis. "Ayam Paha Atas 60pcs")
  // Urutkan alias terpanjang dulu agar "dada lembut" menang atas "dada"
  const sortedEntries = Array.from(lookup.exactMap.entries()).sort(
    (a, b) => b[0].length - a[0].length
  );
  for (const [alias, master] of sortedEntries) {
    if (alias.length >= 4 && normalized.includes(alias)) {
      return master;
    }
  }

  return null;
}

function matchReceiptItems(rawItems = [], masterItems = []) {
  const lookup = buildLookup(masterItems);
  const matchedByItemId = new Map();
  const ignoredItems = [];
  const warnings = [];

  for (const raw of rawItems) {
    const rawName = raw && raw.name ? String(raw.name).trim() : '';

    if (!raw || raw.is_chicken === false) {
      ignoredItems.push({
        name: rawName || '(tanpa nama)',
        quantity: raw ? raw.quantity : null,
        total_price: raw ? raw.total_price : null,
        reason: 'bukan_ayam',
      });
      continue;
    }

    const master = findMatchedItem(rawName, lookup);
    if (!master) {
      ignoredItems.push({
        name: rawName || '(tanpa nama)',
        quantity: raw.quantity ?? null,
        total_price: raw.total_price ?? null,
        reason: 'potongan_tidak_dikenali',
      });
      warnings.push(
        `Item "${rawName || '(tanpa nama)'}" tidak cocok dengan 6 potongan ayam resmi dan diabaikan.`
      );
      continue;
    }

    const rawQty = Number(raw.quantity);
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      ignoredItems.push({
        name: rawName,
        quantity: raw.quantity ?? null,
        total_price: raw.total_price ?? null,
        reason: 'jumlah_tidak_valid',
      });
      warnings.push(`Jumlah pada item "${rawName}" tidak valid dan diabaikan.`);
      continue;
    }

    let normalizedQty = rawQty;
    if (!Number.isInteger(rawQty)) {
      normalizedQty = Math.ceil(rawQty);
      warnings.push(
        `Jumlah item "${rawName}" (${rawQty}) dibulatkan ke ${normalizedQty} potong utuh. Mohon periksa kembali.`
      );
    }

    const unitPrice = Number(raw.unit_price);
    const rawTotalPrice = Number(raw.total_price);
    let totalPrice = 0;
    if (Number.isFinite(rawTotalPrice) && rawTotalPrice >= 0) {
      totalPrice = rawTotalPrice;
    } else if (Number.isFinite(unitPrice) && unitPrice >= 0) {
      totalPrice = Math.round(normalizedQty * unitPrice);
    }

    if (matchedByItemId.has(master.id)) {
      const existing = matchedByItemId.get(master.id);
      existing.quantity += normalizedQty;
      existing.total_price += totalPrice;
      warnings.push(
        `Ditemukan lebih dari satu baris untuk "${master.name}" pada nota; jumlah dan harga telah digabung.`
      );
    } else {
      matchedByItemId.set(master.id, {
        item_id: master.id,
        item_code: master.code,
        item_name: master.name,
        raw_name: rawName,
        quantity: normalizedQty,
        total_price: totalPrice,
      });
    }
  }

  return {
    items: Array.from(matchedByItemId.values()),
    ignored_items: ignoredItems,
    warnings,
  };
}

module.exports = {
  normalizeText,
  matchReceiptItems,
};
