const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { mapAiError, mapErrorToAiLogStatus } = require('../../src/integrations/ai-error.mapper');
const { createLiveAiClient } = require('../../src/integrations/ai-service.client');

jest.mock('axios');

describe('P7 Hardening — AI Client Retry/Mapper & Artefak Kontrak/Postman', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ai-error.mapper memetakan timeout, 429, 422, dan 5xx ke kode error & status log yang tepat', () => {
    const timeoutErr = mapAiError({ code: 'ECONNABORTED' }, 'forecast');
    expect(timeoutErr.httpStatus).toBe(504);
    expect(timeoutErr.code).toBe('AI_SERVICE_TIMEOUT');
    expect(mapErrorToAiLogStatus(timeoutErr)).toBe('timeout');

    const quotaErr = mapAiError({ response: { status: 429 } }, 'receipt_scan');
    expect(quotaErr.httpStatus).toBe(429);
    expect(quotaErr.code).toBe('AI_QUOTA_EXCEEDED');
    expect(mapErrorToAiLogStatus(quotaErr)).toBe('quota_exceeded');

    const unreadableErr = mapAiError(
      { response: { status: 422, data: { detail: { message: 'Foto buram' } } } },
      'receipt_scan'
    );
    expect(unreadableErr.httpStatus).toBe(422);
    expect(unreadableErr.code).toBe('RECEIPT_UNREADABLE');
    expect(mapErrorToAiLogStatus(unreadableErr)).toBe('unreadable');

    const unavailableErr = mapAiError({ response: { status: 503 } }, 'forecast');
    expect(unavailableErr.httpStatus).toBe(503);
    expect(unavailableErr.code).toBe('AI_SERVICE_UNAVAILABLE');
    expect(mapErrorToAiLogStatus(unavailableErr)).toBe('unavailable');
  });

  test('live ai-service client melakukan 1x retry pada scanReceipt saat error transien dan 0 retry pada predict', async () => {
    const mockPost = jest.fn();
    const mockGet = jest.fn();
    axios.create.mockReturnValue({ post: mockPost, get: mockGet });

    const client = createLiveAiClient({
      baseURL: 'https://ai.example.com',
      apiKey: 'secret-key',
      predictTimeoutMs: 5000,
      scanTimeoutMs: 15000,
    });

    // predict: tidak retry saat gagal
    mockPost.mockRejectedValueOnce({ code: 'ECONNABORTED' });
    await expect(client.predict({ as_of_date: '2026-12-08', horizon_days: 1, history_30d: [] })).rejects.toMatchObject({
      code: 'AI_SERVICE_TIMEOUT',
      httpStatus: 504,
    });
    expect(mockPost).toHaveBeenCalledTimes(1);

    // scanReceipt: gagal 1x (503) lalu sukses pada percobaan ke-2
    mockPost.mockReset();
    mockPost
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockResolvedValueOnce({ data: { model_name: 'gemini-2.5-flash', items: [] } });

    const scanRes = await client.scanReceipt({
      buffer: Buffer.from('img'),
      mimetype: 'image/jpeg',
      originalname: 'nota.jpg',
    });
    expect(scanRes.model_name).toBe('gemini-2.5-flash');
    expect(mockPost).toHaveBeenCalledTimes(2);

    // health: tidak melempar error saat down
    mockGet.mockRejectedValueOnce(new Error('network error'));
    await expect(client.health()).resolves.toBe('down');
  });

  test('seluruh berkas kontrak OpenAPI, error-codes, DS handoff, dan koleksi Postman valid', () => {
    const contractsDir = path.resolve(__dirname, '../../contracts');
    for (const file of [
      'README.md',
      'core-api.openapi.yaml',
      'ai-service.openapi.yaml',
      'data-science-handoff.md',
      'error-codes.md',
    ]) {
      const content = fs.readFileSync(path.join(contractsDir, file), 'utf8');
      expect(content.length).toBeGreaterThan(100);
    }

    const postmanPath = path.resolve(
      __dirname,
      '../postman/StokSarjana.postman_collection.json'
    );
    const postman = JSON.parse(fs.readFileSync(postmanPath, 'utf8'));
    expect(postman.info.name).toContain('StokSarjana');
    expect(postman.item.length).toBeGreaterThanOrEqual(4);
  });
});
