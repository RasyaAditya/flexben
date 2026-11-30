const JAKARTA = 'Asia/Jakarta';
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: JAKARTA, year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Tanggal hari ini di Jakarta, format YYYY-MM-DD. */
export function todayJakarta(now = new Date()) {
  return dayFormat.format(now);
}

function parts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

function pad(n) {
  return String(n).padStart(2, '0');
}

/** Tambah tahun; 29 Februari menjadi 28 Februari di tahun non-kabisat. */
export function addYears(iso, years) {
  const { y, m, d } = parts(iso);
  const target = y + years;
  const last = new Date(Date.UTC(target, m, 0)).getUTCDate();
  return `${target}-${pad(m)}-${pad(Math.min(d, last))}`;
}

export const yearOf = (iso) => parts(iso).y;
export const monthOf = (iso) => iso.slice(0, 7);
