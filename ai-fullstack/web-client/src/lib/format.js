const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/**
 * Mengembalikan tanggal hari ini dalam zona Asia/Jakarta (YYYY-MM-DD).
 */
export function getTodayWib() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Mengembalikan jam sekarang dalam zona Asia/Jakarta (HH.mm).
 */
export function getCurrentTimeWib() {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(new Date()).replace(':', '.');
}

/**
 * Format timestamp ISO (mis. dari core-api `created_at`) ke jam WIB (HH.mm).
 */
export function formatTimeWib(isoTimestamp) {
  if (!isoTimestamp) return '00.00';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '00.00';
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(parsed).replace(':', '.');
}

/**
 * Parse tanggal YYYY-MM-DD secara aman tanpa geser timezone.
 */
function parseIsoDate(isoDate) {
  if (!isoDate) return null;
  const parts = String(isoDate).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

/**
 * Menggeser tanggal YYYY-MM-DD sebanyak `deltaDays` hari (positif/negatif).
 */
export function addDaysIso(isoDate, deltaDays) {
  const d = parseIsoDate(isoDate);
  if (!d) return isoDate;
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Mengembalikan index hari (0 = Minggu .. 6 = Sabtu) dan nama hari Indonesia.
 */
export function getDayOfWeekIndex(isoDate) {
  const d = parseIsoDate(isoDate);
  return d ? d.getDay() : 0;
}

export function getDayNameId(isoDate) {
  return DAYS_ID[getDayOfWeekIndex(isoDate)] || '-';
}

/**
 * Format: "Des 2026" atau "Des"
 */
export function formatMonthYearId(year, monthIndex, includeYear = true) {
  const name = MONTHS_SHORT_ID[monthIndex] || '-';
  return includeYear ? `${name} ${year}` : name;
}

export function formatMonthFullId(monthIndex) {
  return MONTHS_FULL_ID[monthIndex] || '-';
}

/**
 * Cek apakah tanggal YYYY-MM-DD lebih besar dari hari ini (WIB).
 */
export function isFutureDateWib(isoDate) {
  if (!isoDate) return false;
  return isoDate > getTodayWib();
}

/**
 * Format: "Selasa, 8 Desember 2026"
 */
export function formatFullDateId(isoDate) {
  const d = parseIsoDate(isoDate);
  if (!d) return '-';
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_FULL_ID[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format: "8 Des 2026"
 */
export function formatShortDateId(isoDate) {
  const d = parseIsoDate(isoDate);
  if (!d) return '-';
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format: "08/12/2026"
 */
export function formatSlashDateId(isoDate) {
  const d = parseIsoDate(isoDate);
  if (!d) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/**
 * Format: "8 Des" atau "08 Des"
 */
export function formatDayMonthId(isoDate, padDay = false) {
  const d = parseIsoDate(isoDate);
  if (!d) return '-';
  const day = padDay ? String(d.getDate()).padStart(2, '0') : String(d.getDate());
  return `${day} ${MONTHS_SHORT_ID[d.getMonth()]}`;
}

/**
 * Format Rupiah tanpa desimal: "Rp750.000" atau "Rp 750.000"
 */
export function formatRupiah(amount, withSpace = false) {
  const value = Math.round(Number(amount) || 0);
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(value));
  const prefix = value < 0 ? '−Rp' : 'Rp';
  return withSpace ? `${prefix} ${formatted}` : `${prefix}${formatted}`;
}

/**
 * Parse string angka Rupiah ("Rp 750.000" atau "750000") menjadi number.
 */
export function parseRupiahInput(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  return digits === '' ? 0 : Number(digits);
}

/**
 * Format angka ribuan untuk input Rupiah (misal 750000 -> "750.000").
 * Membulatkan angka desimal (number) terlebih dahulu agar 154888.89 -> "154.889", bukan "15.488.889".
 */
export function formatThousandsId(num) {
  if (num === '' || num === null || num === undefined) return '';
  if (typeof num === 'number') {
    if (!Number.isFinite(num)) return '';
    return new Intl.NumberFormat('id-ID').format(Math.max(0, Math.round(num)));
  }
  const digits = String(num).replace(/[^\d]/g, '');
  if (!digits) return '';
  return new Intl.NumberFormat('id-ID').format(Number(digits));
}

/**
 * Format selisih potong bertanda (+2 potong, −2 potong, 0 potong).
 */
export function formatSignedPotong(diff) {
  const n = Number(diff) || 0;
  if (n > 0) return `+${n} potong`;
  if (n < 0) return `−${Math.abs(n)} potong`;
  return '0 potong';
}

/**
 * Format ukuran file (misal 124 KB / 1,2 MB).
 */
export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
