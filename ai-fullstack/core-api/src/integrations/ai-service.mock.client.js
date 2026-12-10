const { ERROR_CODES } = require('../config/constants');
const AppError = require('../utils/app-error');
const { addDays, isSunday } = require('../utils/date.util');

// Static require agar bundler serverless (Vercel) selalu menyertakan file mock JSON
const MOCK_PAYLOADS = Object.freeze({
  'ai-predict.success.json': require('../../contracts/mocks/ai-predict.success.json'),
  'ai-predict.timeout.json': require('../../contracts/mocks/ai-predict.timeout.json'),
  'ai-scan-receipt.success.json': require('../../contracts/mocks/ai-scan-receipt.success.json'),
  'ai-scan-receipt.unreadable.json': require('../../contracts/mocks/ai-scan-receipt.unreadable.json'),
  'ai-scan-receipt.quota.json': require('../../contracts/mocks/ai-scan-receipt.quota.json'),
});

function readMockJson(filename) {
  return structuredClone(MOCK_PAYLOADS[filename]);
}

function createMockAiClient(options = {}) {
  const predictScenario = options.predictScenario || process.env.AI_MOCK_PREDICT_SCENARIO || 'success';
  const scanScenario = options.scanScenario || process.env.AI_MOCK_SCAN_SCENARIO || 'success';

  async function predict(payload) {
    if (predictScenario === 'timeout') {
      const errData = readMockJson('ai-predict.timeout.json');
      throw AppError.gatewayTimeout(
        errData.error.message || 'Waktu tunggu layanan prediksi AI habis.',
        ERROR_CODES.AI_SERVICE_TIMEOUT
      );
    }

    const template = readMockJson('ai-predict.success.json');
    const horizonDays = Number(payload.horizon_days) || 1;
    const asOfDate = payload.as_of_date;

    // Sesuaikan tanggal prediksi dengan as_of_date + 1..horizonDays (Minggu wajib 0)
    const predictions = [];
    for (let i = 1; i <= horizonDays; i += 1) {
      const targetDate = addDays(asOfDate, i);
      const basePoint = template.predictions[(i - 1) % template.predictions.length];
      predictions.push({
        date: targetDate,
        predicted_usage: isSunday(targetDate) ? 0 : Number(basePoint.predicted_usage),
      });
    }

    return {
      model_name: template.model_name,
      model_version: template.model_version,
      predictions,
    };
  }

  async function scanReceipt() {
    if (scanScenario === 'unreadable') {
      const errData = readMockJson('ai-scan-receipt.unreadable.json');
      throw AppError.unprocessable(
        `${errData.detail.message} Silakan isi manual.`,
        ERROR_CODES.RECEIPT_UNREADABLE
      );
    }

    if (scanScenario === 'quota') {
      const errData = readMockJson('ai-scan-receipt.quota.json');
      throw AppError.tooManyRequests(
        `${errData.detail.message} Silakan isi manual.`,
        ERROR_CODES.AI_QUOTA_EXCEEDED
      );
    }

    if (scanScenario === 'timeout') {
      throw AppError.gatewayTimeout(
        'Waktu tunggu pemindaian nota habis. Silakan coba lagi atau isi manual.',
        ERROR_CODES.AI_SERVICE_TIMEOUT
      );
    }

    return readMockJson('ai-scan-receipt.success.json');
  }

  async function health() {
    return 'mock';
  }

  return {
    mode: 'mock',
    predict,
    scanReceipt,
    health,
  };
}

module.exports = {
  createMockAiClient,
};
