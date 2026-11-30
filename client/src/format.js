const TZ = 'Asia/Jakarta';
const rupiahFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});

/** "Rp 3,650,000" */
export function rupiah(value) {
  const n = Number(value);
  return `Rp ${rupiahFormat.format(Number.isFinite(n) ? n : 0)}`;
}

/** Angka dengan pemisah ribuan untuk kolom input, tanpa "Rp". */
export const thousands = (value) => (Number.isFinite(Number(value)) && value !== '' && value !== null ? rupiahFormat.format(Number(value)) : '');

/** Mengambil bilangan bulat dari teks bebas ("1.500.000" menjadi 1500000); null bila kosong. */
export function parseDigits(text) {
  const digits = String(text ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** "Apr 2026 – Mar 2027" for the Flexben period that starts in the given year. */
export const periodLabel = (year) => `Apr ${year} – Mar ${Number(year) + 1}`;

const parseDate = (iso) => {
  if (!iso) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00+07:00`) : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function formatDate(iso) {
  const d = parseDate(iso);
  return d ? dateFormat.format(d) : '-';
}

export function formatDateTime(iso) {
  const d = parseDate(iso);
  return d ? dateTimeFormat.format(d).replace(/\./g, ':') : '-';
}

export function fileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const statusTone = (status) => (status === 'RECORDED' || status === 'ACTIVE' ? 'ok' : 'muted');

export function benefitSummary(r) {
  const parts = [];
  if (r.leave) parts.push(`Annual Leave ${r.daysLeave} day${r.daysLeave > 1 ? 's' : ''}`);
  if (r.longLeave) parts.push(`Special Reward ${r.daysLongLeave} day${r.daysLongLeave > 1 ? 's' : ''}`);
  if (r.medical) parts.push('Medical');
  if (r.termlife) parts.push('Termlife');
  return parts.join(', ') || '-';
}

export const PHONE_PATTERN = /^\+?\d{8,15}$/;
