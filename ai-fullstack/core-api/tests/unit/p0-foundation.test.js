const { parseEnv } = require('../../src/config/env');
const {
  isValidDateString,
  isFutureDate,
  addDays,
  isSunday,
  getDayOfWeekMon0,
  enumerateDates,
} = require('../../src/utils/date.util');
const { parsePagination, buildPaginationMeta } = require('../../src/utils/pagination.util');
const { extractImageMetadata } = require('../../src/utils/file.util');

describe('P0 Foundation — Config & Utils', () => {
  describe('config/env (fail-fast Joi)', () => {
    test('gagal bila DATABASE_URL atau JWT_SECRET tidak ada', () => {
      expect(() => parseEnv({ NODE_ENV: 'development' })).toThrow(
        /Konfigurasi environment tidak valid/
      );
    });

    test('gagal bila AI_SERVICE_MODE=live tetapi AI_SERVICE_URL dan AI_SERVICE_API_KEY kosong', () => {
      expect(() =>
        parseEnv({
          NODE_ENV: 'production',
          DATABASE_URL: 'postgresql://user:pass@ep-demo.neon.tech/db?sslmode=require',
          JWT_SECRET: 'super-secret-jwt-key-123456',
          AI_SERVICE_MODE: 'live',
        })
      ).toThrow(/Konfigurasi environment tidak valid/);
    });

    test('berhasil memuat nilai default pada mode mock', () => {
      const parsed = parseEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@ep-demo.neon.tech/db?sslmode=require',
        JWT_SECRET: 'super-secret-jwt-key-123456',
        CORS_ORIGINS: 'http://localhost:5173, https://stoksarjana.vercel.app',
      });

      expect(parsed.port).toBe(3000);
      expect(parsed.aiServiceMode).toBe('mock');
      expect(parsed.corsOrigins).toEqual([
        'http://localhost:5173',
        'https://stoksarjana.vercel.app',
      ]);
      expect(parsed.aiPredictTimeoutMs).toBe(8000);
      expect(parsed.aiScanTimeoutMs).toBe(20000);
    });
  });

  describe('utils/date.util (WIB / YYYY-MM-DD)', () => {
    test('memvalidasi tanggal kalender dengan tepat', () => {
      expect(isValidDateString('2026-12-06')).toBe(true);
      expect(isValidDateString('2026-02-29')).toBe(false);
      expect(isValidDateString('2024-02-29')).toBe(true);
      expect(isValidDateString('06-12-2026')).toBe(false);
    });

    test('mendeteksi tanggal masa depan, hari Minggu, dan enumerasi tanggal', () => {
      expect(isFutureDate('2026-12-07', '2026-12-06')).toBe(true);
      expect(isFutureDate('2026-12-06', '2026-12-06')).toBe(false);
      expect(addDays('2026-12-01', 5)).toBe('2026-12-06');
      expect(isSunday('2026-12-06')).toBe(true);
      expect(getDayOfWeekMon0('2026-12-06')).toBe(6);
      expect(getDayOfWeekMon0('2026-12-07')).toBe(0);
      expect(enumerateDates('2026-12-01', '2026-12-03')).toEqual([
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
      ]);
    });
  });

  describe('utils/pagination.util', () => {
    test('menggunakan default dan membatasi MAX_LIMIT', () => {
      expect(parsePagination({})).toEqual({ page: 1, limit: 20, offset: 0 });
      expect(parsePagination({ page: '3', limit: '500' })).toEqual({
        page: 3,
        limit: 100,
        offset: 200,
      });
      expect(buildPaginationMeta(1, 20, 57)).toEqual({ page: 1, limit: 20, total: 57 });
    });
  });

  describe('utils/file.util', () => {
    test('mengekstrak metadata gambar tanpa menyimpan buffer mentah', () => {
      const meta = extractImageMetadata({
        buffer: Buffer.from('fake-image-bytes'),
        size: 16,
        mimetype: 'image/jpeg',
      });

      expect(meta).toEqual({
        sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        size_bytes: 16,
        mime_type: 'image/jpeg',
      });
      expect(meta.buffer).toBeUndefined();
    });
  });
});
