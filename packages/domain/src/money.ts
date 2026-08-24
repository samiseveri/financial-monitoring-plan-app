/** Decimal helpers using string + integer scaling (8 dp) to avoid float money errors. */

const SCALE = 8n;
const FACTOR = 10n ** SCALE;

export function parseMoney(value: string | number): bigint {
  const s = typeof value === 'number' ? value.toFixed(8) : value.trim();
  if (!s || s === '-') return 0n;
  const neg = s.startsWith('-');
  const raw = neg ? s.slice(1) : s;
  const [whole, frac = ''] = raw.split('.');
  const fracPadded = (frac + '00000000').slice(0, 8);
  const n = BigInt(whole || '0') * FACTOR + BigInt(fracPadded);
  return neg ? -n : n;
}

export function formatMoney(n: bigint, dp = 2): string {
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const whole = abs / FACTOR;
  const frac = abs % FACTOR;
  const fracStr = frac.toString().padStart(8, '0').slice(0, dp);
  return `${neg ? '-' : ''}${whole.toString()}.${fracStr}`;
}

export function add(a: bigint, b: bigint): bigint {
  return a + b;
}

export function sub(a: bigint, b: bigint): bigint {
  return a - b;
}

export function mul(a: bigint, b: bigint): bigint {
  return (a * b) / FACTOR;
}

export function div(a: bigint, b: bigint): bigint {
  if (b === 0n) return 0n;
  return (a * FACTOR) / b;
}

export function pctChange(current: bigint, previous: bigint): bigint {
  if (previous === 0n) return 0n;
  return div(mul(sub(current, previous), parseMoney('100')), previous);
}

export function toNumber(n: bigint): number {
  return Number(formatMoney(n, 8));
}
