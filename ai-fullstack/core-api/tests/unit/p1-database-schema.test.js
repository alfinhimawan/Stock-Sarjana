const fs = require('fs');
const path = require('path');

const { DS_SQL_DIR, DS_SQL_FILES } = require('../../scripts/load-ds-data');
const { SEEDS_DIR, SEED_FILES } = require('../../scripts/seed');
const { parseCliArgs } = require('../../scripts/create-coordinator');

const dsUsageRepo = require('../../src/repositories/ds-usage.repository');
const dsSafetyStockRepo = require('../../src/repositories/ds-safety-stock.repository');
const userRepo = require('../../src/repositories/user.repository');
const itemRepo = require('../../src/repositories/item.repository');
const thresholdRepo = require('../../src/repositories/threshold.repository');

const MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migrations');
const REPOSITORIES_DIR = path.resolve(__dirname, '../../src/repositories');

describe('P1 Database — Verifikasi Migrasi, Seed, Skrip DS, & Guard Repository', () => {
  test('seluruh 10 file migrasi (001–010) lengkap dengan blok Up & Down dan tanpa 011 (T2)', () => {
    const sqlFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    expect(sqlFiles).toEqual([
      '001_create_users.sql',
      '002_create_items.sql',
      '003_create_stock_opening.sql',
      '004_create_stock_in.sql',
      '005_create_stock_out.sql',
      '006_create_stock_opname.sql',
      '007_create_stock_thresholds.sql',
      '008_create_ai_request_logs.sql',
      '009_create_purchase_recommendations.sql',
      '010_create_view_daily_usage_unified.sql',
    ]);

    for (const file of sqlFiles) {
      const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      expect(content).toMatch(/--\s*Up Migration/i);
      expect(content).toMatch(/--\s*Down Migration/i);
    }
  });

  test('memenuhi aturan kritis skema: users tanpa role, 007 UNIQUE NULLS NOT DISTINCT, 010 cast ::INTEGER', () => {
    const sql001 = fs.readFileSync(path.join(MIGRATIONS_DIR, '001_create_users.sql'), 'utf8');
    expect(sql001).not.toMatch(/\brole\b/i);

    const sql007 = fs.readFileSync(
      path.join(MIGRATIONS_DIR, '007_create_stock_thresholds.sql'),
      'utf8'
    );
    expect(sql007).toMatch(/UNIQUE\s+NULLS\s+NOT\s+DISTINCT\s*\(\s*scope\s*,\s*item_id\s*\)/i);

    const sql008 = fs.readFileSync(
      path.join(MIGRATIONS_DIR, '008_create_ai_request_logs.sql'),
      'utf8'
    );
    expect(sql008).toMatch(/fk_stock_in_ai_log/i);

    const sql010 = fs.readFileSync(
      path.join(MIGRATIONS_DIR, '010_create_view_daily_usage_unified.sql'),
      'utf8'
    );
    expect(sql010).toMatch(/CREATE OR REPLACE VIEW v_daily_usage_unified/i);
    expect(sql010).toMatch(/is_dummy\s*=\s*false/i);
    expect(sql010).toMatch(/COALESCE\(app\.pemakaian_ayam,\s*ds\.pemakaian_ayam\)::INTEGER/i);
    expect(sql010).not.toMatch(/pemakaian_aktual_fisik/i);
  });

  test('skrip load-ds-data dan seed menunjuk file SQL asli yang tersedia', () => {
    for (const filename of DS_SQL_FILES) {
      expect(fs.existsSync(path.join(DS_SQL_DIR, filename))).toBe(true);
    }

    for (const filename of SEED_FILES) {
      expect(fs.existsSync(path.join(SEEDS_DIR, filename))).toBe(true);
    }

    const itemsSeed = fs.readFileSync(path.join(SEEDS_DIR, '001_items.sql'), 'utf8');
    for (const cut of ['Dada Tulang', 'Paha Atas', 'Paha Bawah', 'Sayap', 'Menthok', 'Dada Lembut']) {
      expect(itemsSeed).toContain(`'${cut}'`);
    }

    const thresholdsSeed = fs.readFileSync(
      path.join(SEEDS_DIR, '002_thresholds_from_ds.sql'),
      'utf8'
    );
    expect(thresholdsSeed).toContain('ds_safety_stock_parameter');
    expect(thresholdsSeed).toContain('Semua Potongan Ayam (Total)');
  });

  test('tidak ada repository yang menulis ke tabel ds_* atau menyentuh kolom sentinel pemakaian_aktual_fisik', () => {
    const repoFiles = fs
      .readdirSync(REPOSITORIES_DIR)
      .filter((name) => name.endsWith('.repository.js'));

    expect(repoFiles.length).toBeGreaterThanOrEqual(12);

    for (const file of repoFiles) {
      const content = fs.readFileSync(path.join(REPOSITORIES_DIR, file), 'utf8');
      expect(content).not.toMatch(/\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE)\s+ds_/i);
      // Komentar dokumentasi boleh menyebut larangan, tapi query SQL tidak boleh memilih kolom sentinel
      const nonCommentLines = content
        .split('\n')
        .filter((line) => !line.trim().startsWith('*') && !line.trim().startsWith('//'))
        .join('\n');
      expect(nonCommentLines).not.toMatch(/pemakaian_aktual_fisik/i);
      expect(nonCommentLines).not.toMatch(/v_fallback_7hari_terakhir/i);
    }
  });

  test('repository meneruskan parameter client transaksi dan filter wajib is_ayam = 1', async () => {
    const mockClient = {
      query: jest.fn().mockResolvedValue({ rows: [] }),
    };

    await userRepo.findByUsername('koordinator', mockClient);
    await itemRepo.lockByIdsForUpdate([1, 2], mockClient);
    await thresholdRepo.findTotal(mockClient);
    await dsSafetyStockRepo.findTotal(mockClient);
    await dsUsageRepo.findUnifiedUsageInRange(
      { startDate: '2026-11-01', endDate: '2026-12-01' },
      mockClient
    );
    await dsUsageRepo.findSupplierPurchasesChickenOnly(
      { dateFrom: '2026-11-01', dateTo: '2026-12-02' },
      mockClient
    );

    expect(mockClient.query).toHaveBeenCalledTimes(6);

    const lockSql = mockClient.query.mock.calls[1][0];
    expect(lockSql).toMatch(/FOR UPDATE/i);

    const supplierSql = mockClient.query.mock.calls[5][0];
    expect(supplierSql).toMatch(/is_ayam\s*=\s*1/i);
  });

  test('parseCliArgs pada create-coordinator.js memparsing argumen CLI dengan benar', () => {
    expect(
      parseCliArgs(['--username', 'koordinator', '--password', 'rahasia123', '--name', 'Koordinator AGS'])
    ).toEqual({
      username: 'koordinator',
      password: 'rahasia123',
      name: 'Koordinator AGS',
    });
  });
});
