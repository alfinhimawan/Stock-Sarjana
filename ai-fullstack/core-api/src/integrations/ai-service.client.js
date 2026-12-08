const axios = require('axios');
const { env } = require('../config/env');
const { isRetryableScanError, mapAiError } = require('./ai-error.mapper');

function createLiveAiClient(config = {}) {
  const baseURL = (config.baseURL || env.aiServiceUrl || '').replace(/\/+$/, '');
  const apiKey = config.apiKey || env.aiServiceApiKey || '';
  const predictTimeoutMs = config.predictTimeoutMs || env.aiPredictTimeoutMs;
  const scanTimeoutMs = config.scanTimeoutMs || env.aiScanTimeoutMs;

  const http = axios.create({
    baseURL,
    headers: {
      'X-API-Key': apiKey,
    },
  });

  /**
   * Prediksi pemakaian ayam harian (TANPA retry agar fallback 7 hari berjalan cepat).
   */
  async function predict(payload) {
    try {
      const response = await http.post('/predict', payload, {
        timeout: predictTimeoutMs,
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response.data;
    } catch (err) {
      throw mapAiError(err, 'forecast');
    }
  }

  /**
   * Scan foto nota (multipart field `image`) dengan retry maksimal 1 kali untuk error transien.
   */
  async function scanReceipt(file) {
    const attemptRequest = async () => {
      const formData = new FormData();
      const blob = new Blob([file.buffer], { type: file.mimetype || 'image/jpeg' });
      formData.append('image', blob, file.originalname || 'receipt.jpg');

      const response = await http.post('/scan-receipt', formData, {
        timeout: scanTimeoutMs,
      });
      return response.data;
    };

    try {
      return await attemptRequest();
    } catch (firstErr) {
      if (isRetryableScanError(firstErr)) {
        try {
          return await attemptRequest();
        } catch (secondErr) {
          throw mapAiError(secondErr, 'receipt_scan');
        }
      }
      throw mapAiError(firstErr, 'receipt_scan');
    }
  }

  /**
   * Cek kesehatan FastAPI ai-service; kegagalan tidak melempar error agar /health core-api tetap 200.
   */
  async function health() {
    if (!baseURL) {
      return 'down';
    }
    try {
      const response = await http.get('/health', { timeout: 3000 });
      return response.status === 200 && response.data && response.data.status === 'ok'
        ? 'ok'
        : 'down';
    } catch {
      return 'down';
    }
  }

  return {
    mode: 'live',
    predict,
    scanReceipt,
    health,
  };
}

module.exports = {
  createLiveAiClient,
};
