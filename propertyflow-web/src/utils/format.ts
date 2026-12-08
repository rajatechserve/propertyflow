const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

// Display-only conversion; money stays as strings everywhere else.
export function formatMoney(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? currency.format(n) : String(value);
}

export function formatDate(value: unknown): string {
  if (typeof value !== 'string' || value === '') return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function humanizeEnum(value: unknown): string {
  if (typeof value !== 'string' || value === '') return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function humanizeKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const COUNT_KEY = /(count|number|invoices|units|properties|tenants|agreements|occupied|vacant)/i;
const MONEY_KEY = /(amount|rent|collect|revenue|income|outstanding|dues?|balance|deposit|paid|pending)/i;

export function isMoneyKey(key: string, value: unknown): boolean {
  if (COUNT_KEY.test(key) && !/amount/i.test(key)) return false;
  if (MONEY_KEY.test(key)) return true;
  return typeof value === 'string' && /^-?\d+\.\d{2}$/.test(value);
}

export function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (/(date|at)$/i.test(key) && typeof value === 'string') return formatDate(value);
  if (isMoneyKey(key, value) && (typeof value === 'number' || typeof value === 'string'))
    return formatMoney(value);
  if (/^[A-Z]+(_[A-Z]+)*$/.test(String(value)) && typeof value === 'string')
    return humanizeEnum(value);
  if (typeof value === 'number') return value.toLocaleString('en-IN');
  return String(value);
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month);
}

export function fullName(t?: { firstName: string; lastName: string } | null): string {
  return t ? `${t.firstName} ${t.lastName}` : '—';
}

export function filenameFromDisposition(header: unknown, fallback: string): string {
  if (typeof header !== 'string') return fallback;
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
    } catch {
      /* fall through to plain filename */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1]?.trim() || fallback;
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}