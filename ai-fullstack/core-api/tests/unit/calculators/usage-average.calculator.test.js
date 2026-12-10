const {
  buildHistory30d,
  calculateFallbackAvg7d,
  buildFallbackPredictions,
} = require('../../../src/services/calculators/usage-average.calculator');

describe('Unit — usage-average.calculator (history_30d & fallback 7 hari buka)', () => {
  test('buildHistory30d menghasilkan tepat 30 tanggal urut naik sampai kemarin, Minggu=0, celah=null+is_missing', () => {
    // as_of_date = 2026-12-08 (Selasa); 30 hari terakhir = 2026-11-08 s.d. 2026-12-07
    // 2026-12-06 adalah Minggu -> 0, is_missing: false
    // 2026-12-02..05 tidak ada data -> null, is_missing: true
    const history = buildHistory30d('2026-12-08', [
      { tanggal: '2026-12-01', pemakaian_ayam: 243 },
      { tanggal: '2026-12-07', pemakaian_ayam: 250 },
    ]);

    expect(history).toHaveLength(30);
    expect(history[0].date).toBe('2026-11-08');
    expect(history[29].date).toBe('2026-12-07');

    const dec01 = history.find((d) => d.date === '2026-12-01');
    const dec02 = history.find((d) => d.date === '2026-12-02');
    const dec06Sunday = history.find((d) => d.date === '2026-12-06');
    const dec07 = history.find((d) => d.date === '2026-12-07');

    expect(dec01).toEqual({ date: '2026-12-01', pemakaian_ayam: 243, is_missing: false });
    expect(dec02).toEqual({ date: '2026-12-02', pemakaian_ayam: null, is_missing: true });
    expect(dec06Sunday).toEqual({ date: '2026-12-06', pemakaian_ayam: 0, is_missing: false });
    expect(dec07).toEqual({ date: '2026-12-07', pemakaian_ayam: 250, is_missing: false });
  });

  test('calculateFallbackAvg7d hanya menghitung hari buka (pemakaian_ayam > 0)', () => {
    const avg = calculateFallbackAvg7d([
      { pemakaian_ayam: 240 },
      { pemakaian_ayam: 260 },
      { pemakaian_ayam: 0 }, // diabaikan (tutup)
      { pemakaian_ayam: 250 },
    ]);
    expect(avg).toBe(250);
    expect(calculateFallbackAvg7d([])).toBe(0);
  });

  test('buildFallbackPredictions mengecualikan hari Minggu (predicted_usage = 0)', () => {
    // 2026-12-12 = Sabtu, 2026-12-13 = Minggu, 2026-12-14 = Senin
    const result = buildFallbackPredictions('2026-12-11', 3, 220);

    expect(result.open_days_count).toBe(2);
    expect(result.predicted_usage_sum).toBe(440);
    expect(result.predictions).toEqual([
      { date: '2026-12-12', predicted_usage: 220 },
      { date: '2026-12-13', predicted_usage: 0 },
      { date: '2026-12-14', predicted_usage: 220 },
    ]);
  });
});
