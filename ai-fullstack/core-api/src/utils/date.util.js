const { TIMEZONE } = require('../config/constants');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatDateWib(date = new Date()) {
  return wibDateFormatter.format(date);
}

function todayWib(now = new Date()) {
  return formatDateWib(now);
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function isFutureDate(dateStr, referenceDateStr = todayWib()) {
  if (!isValidDateString(dateStr) || !isValidDateString(referenceDateStr)) {
    throw new Error('Format tanggal harus YYYY-MM-DD yang valid.');
  }
  return dateStr > referenceDateStr;
}

function addDays(dateStr, days) {
  if (!isValidDateString(dateStr)) {
    throw new Error('Format tanggal harus YYYY-MM-DD yang valid.');
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day + days));
  return utcDate.toISOString().slice(0, 10);
}

function getDayOfWeekMon0(dateStr) {
  if (!isValidDateString(dateStr)) {
    throw new Error('Format tanggal harus YYYY-MM-DD yang valid.');
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Minggu..6=Sabtu
  return (utcDay + 6) % 7; // 0=Senin..6=Minggu (selaras kolom hari_ke DS)
}

function isSunday(dateStr) {
  return getDayOfWeekMon0(dateStr) === 6;
}

function enumerateDates(startDateStr, endDateStr) {
  if (!isValidDateString(startDateStr) || !isValidDateString(endDateStr)) {
    throw new Error('Format tanggal harus YYYY-MM-DD yang valid.');
  }
  if (startDateStr > endDateStr) {
    return [];
  }
  const dates = [];
  let cursor = startDateStr;
  while (cursor <= endDateStr) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

module.exports = {
  formatDateWib,
  todayWib,
  isValidDateString,
  isFutureDate,
  addDays,
  getDayOfWeekMon0,
  isSunday,
  enumerateDates,
};
