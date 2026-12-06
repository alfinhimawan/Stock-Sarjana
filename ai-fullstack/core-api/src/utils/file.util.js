const crypto = require('crypto');

function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Ekstrak metadata gambar untuk ai_request_logs tanpa menyimpan isi file gambar.
 */
function extractImageMetadata(file) {
  if (!file || !file.buffer) {
    return null;
  }

  return {
    sha256: computeSha256(file.buffer),
    size_bytes: file.size ?? file.buffer.length,
    mime_type: file.mimetype || 'application/octet-stream',
  };
}

module.exports = {
  computeSha256,
  extractImageMetadata,
};
